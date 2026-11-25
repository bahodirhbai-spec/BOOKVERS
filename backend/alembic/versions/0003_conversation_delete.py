"""Per-user ( Telegram-style ) conversation deletion

Revision ID: 0003
Revises: 0002
Create Date: 2026-11-25
"""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

COLUMNS = ("hidden_for_participant1", "hidden_for_participant2")


def upgrade():
    inspector = sa.inspect(op.get_bind())
    existing = {c["name"] for c in inspector.get_columns("conversations")}
    for name in COLUMNS:
        if name not in existing:
            op.add_column(
                "conversations",
                sa.Column(name, sa.Boolean(), nullable=False, server_default=sa.false()),
            )


def downgrade():
    inspector = sa.inspect(op.get_bind())
    existing = {c["name"] for c in inspector.get_columns("conversations")}
    for name in COLUMNS:
        if name in existing:
            op.drop_column("conversations", name)
