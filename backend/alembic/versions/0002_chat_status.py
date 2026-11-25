"""Chat read receipts, presence and blocked users

Revision ID: 0002
Revises: 0001
Create Date: 2026-11-25
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    columns = {c["name"] for c in inspector.get_columns("messages")}
    if "read_at" not in columns:
        op.add_column("messages", sa.Column("read_at", sa.DateTime(), nullable=True))

    if "blocked_users" not in inspector.get_table_names():
        op.create_table(
            "blocked_users",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column(
                "blocker_id", sa.Integer(),
                sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True,
            ),
            sa.Column(
                "blocked_id", sa.Integer(),
                sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True,
            ),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.UniqueConstraint("blocker_id", "blocked_id", name="uq_blocked_users_pair"),
        )
        op.create_index("ix_blocked_users_blocker_id", "blocked_users", ["blocker_id"])
        op.create_index("ix_blocked_users_blocked_id", "blocked_users", ["blocked_id"])


def downgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "blocked_users" in inspector.get_table_names():
        op.drop_index("ix_blocked_users_blocked_id", table_name="blocked_users")
        op.drop_index("ix_blocked_users_blocker_id", table_name="blocked_users")
        op.drop_table("blocked_users")
    if "read_at" in {c["name"] for c in inspector.get_columns("messages")}:
        op.drop_column("messages", "read_at")
