/* BOOKVERSE — lightweight client-side translations (UZ / EN / RU). */
(function () {
  'use strict';

  var LANG_KEY = 'bv_lang';
  var current = 'uz';

  var TEXT = {
    'nav.home': { uz: 'Bosh sahifa', en: 'Home', ru: 'Главная' },
    'nav.library': { uz: 'Kutubxona', en: 'Library', ru: 'Библиотека' },
    'nav.latest': { uz: "Eng so'nggilari", en: 'Latest', ru: 'Новинки' },
    'nav.dashboard': { uz: 'Panelim', en: 'My dashboard', ru: 'Мой кабинет' },
    'nav.add': { uz: "Kitob qo'shish", en: 'Add a book', ru: 'Добавить книгу' },
    'nav.chat': { uz: 'Xabarlar', en: 'Messages', ru: 'Сообщения' },
    'nav.login': { uz: 'Kirish', en: 'Sign in', ru: 'Войти' },
    'nav.register': { uz: "Ro'yxatdan o'tish", en: 'Sign up', ru: 'Регистрация' },
    'nav.logout': { uz: 'Chiqish', en: 'Sign out', ru: 'Выйти' },
    'nav.search': { uz: 'Qidirish', en: 'Search', ru: 'Поиск' },
    'nav.searchPlaceholder': { uz: 'Kitob yoki muallif qidirish...', en: 'Search a book or author...', ru: 'Поиск книги или автора...' },
    'nav.notifications': { uz: 'Bildirishnomalar', en: 'Notifications', ru: 'Уведомления' },
    'nav.menu': { uz: 'Menyu', en: 'Menu', ru: 'Меню' },
    'nav.brandAria': { uz: 'BOOKVERSE bosh sahifa', en: 'BOOKVERSE home', ru: 'Главная BOOKVERSE' },
    'theme.light': { uz: "Yorug' mavzuga o'tish", en: 'Switch to light theme', ru: 'Светлая тема' },
    'theme.dark': { uz: "Qorong'u mavzuga o'tish", en: 'Switch to dark theme', ru: 'Тёмная тема' },

    'nav.profile': { uz: 'Profilim', en: 'My profile', ru: 'Мой профиль' },

    'auth.loginEyebrow': { uz: 'Xush kelibsiz', en: 'Welcome back', ru: 'Добро пожаловать' },
    'auth.loginTitle': { uz: 'Hisobingizga kiring', en: 'Sign in to your account', ru: 'Войдите в аккаунт' },
    'auth.loginSub': { uz: "Kitoblar olamiga qaytadan sho'ng'ing.", en: 'Jump back into the world of books.', ru: 'Снова окунитесь в мир книг.' },
    'auth.loginLabel': { uz: 'Email yoki foydalanuvchi nomi', en: 'Email or username', ru: 'Email или имя пользователя' },
    'auth.loginPlaceholder': { uz: 'siz@example.com yoki foydalanuvchi_nomi', en: 'you@example.com or username', ru: 'you@example.com или имя' },
    'auth.password': { uz: 'Parol', en: 'Password', ru: 'Пароль' },
    'auth.passwordPlaceholder': { uz: 'Parolingiz', en: 'Your password', ru: 'Ваш пароль' },
    'auth.forgotLink': { uz: 'Parolingizni unutdingizmi?', en: 'Forgot your password?', ru: 'Забыли пароль?' },
    'auth.noAccount': { uz: "Hisobingiz yo'qmi?", en: "Don't have an account?", ru: 'Нет аккаунта?' },
    'auth.haveAccount': { uz: 'Allaqachon hisobingiz bormi?', en: 'Already have an account?', ru: 'Уже есть аккаунт?' },
    'auth.badgeSave': { uz: 'Kitoblarni saqlash', en: 'Save books', ru: 'Сохраняйте книги' },
    'auth.badgeChat': { uz: 'Mualliflar bilan suhbat', en: 'Chat with authors', ru: 'Общайтесь с авторами' },
    'auth.alreadyLoggedIn': { uz: 'Siz allaqachon tizimga kiringansiz:', en: 'You are already signed in as', ru: 'Вы уже вошли как' },
    'auth.switchAccount': { uz: 'Boshqa account bilan kirish uchun', en: 'To sign in with another account', ru: 'Чтобы войти в другой аккаунт' },
    'auth.resetSuccess': { uz: 'Parolingiz yangilandi. Endi yangi parol bilan kiring.', en: 'Your password was updated. Sign in with the new password.', ru: 'Пароль обновлён. Войдите с новым паролем.' },
    'auth.needLogin': { uz: "Davom etish uchun avval tizimga kiring yoki ro'yxatdan o'ting.", en: 'To continue, sign in or create an account first.', ru: 'Чтобы продолжить, войдите или зарегистрируйтесь.' },
    'auth.needReader': { uz: "Bu amal uchun avval tizimga kiring yoki ro'yxatdan o'ting. O'qish bepul.", en: 'Sign in or create an account to do this. Reading is free.', ru: 'Войдите или зарегистрируйтесь для этого действия. Чтение бесплатно.' },
    'auth.registerToContinue': { uz: "Davom etish uchun avval ro'yxatdan o'ting.", en: 'Please create an account to continue.', ru: 'Зарегистрируйтесь, чтобы продолжить.' },
    'auth.registerForReader': { uz: "Saqlash, xatcho'p, izoh va yuklab olish uchun ro'yxatdan o'ting.", en: 'Create an account to save, bookmark, comment and download.', ru: 'Зарегистрируйтесь, чтобы сохранять, делать закладки, комментировать и скачивать.' },
    'auth.registerEyebrow': { uz: "BOOKVERSEga qo'shiling", en: 'Join BOOKVERSE', ru: 'Присоединяйтесь к BOOKVERSE' },
    'auth.registerTitle': { uz: 'Yangi hisob yaratish', en: 'Create a new account', ru: 'Создать аккаунт' },
    'auth.registerSub': { uz: "Kitoblar va mualliflar bilan to'la hamjamiyatga qo'shiling.", en: 'Join a community full of books and authors.', ru: 'Присоединяйтесь к сообществу книг и авторов.' },
    'auth.fullName': { uz: "To'liq ism", en: 'Full name', ru: 'Полное имя' },
    'auth.fullNamePlaceholder': { uz: 'Ism Familya', en: 'First Last', ru: 'Имя Фамилия' },
    'auth.username': { uz: 'Foydalanuvchi nomi', en: 'Username', ru: 'Имя пользователя' },
    'auth.usernamePlaceholder': { uz: 'kitobxon01', en: 'reader01', ru: 'chitatel01' },
    'auth.email': { uz: 'Email manzil', en: 'Email address', ru: 'Email адрес' },
    'auth.emailPlaceholder': { uz: 'siz@example.com', en: 'you@example.com', ru: 'you@example.com' },
    'auth.passwordMin': { uz: 'Kamida 8 belgi', en: 'At least 8 characters', ru: 'Не менее 8 символов' },
    'auth.passwordHint': { uz: "Parol kamida 8 belgidan iborat bo'lishi kerak.", en: 'The password must be at least 8 characters long.', ru: 'Пароль должен содержать не менее 8 символов.' },
    'auth.confirmPassword': { uz: 'Parolni takrorlang', en: 'Repeat password', ru: 'Повторите пароль' },
    'auth.confirmPlaceholder': { uz: 'Parolni qayta kiriting', en: 'Re-enter the password', ru: 'Введите пароль ещё раз' },
    'auth.resetEyebrow': { uz: 'Parolni tiklash', en: 'Password recovery', ru: 'Восстановление пароля' },
    'auth.forgotTitle': { uz: 'Parolingizni unutdingizmi?', en: 'Forgot your password?', ru: 'Забыли пароль?' },
    'auth.forgotSub': { uz: "Email yoki foydalanuvchi nomingizni kiriting — parolni tiklash havolasini yuboramiz.", en: 'Enter your email or username and we will send a reset link.', ru: 'Введите email или имя пользователя — мы отправим ссылку для сброса.' },
    'auth.sendReset': { uz: 'Tiklash havolasini yuborish', en: 'Send reset link', ru: 'Отправить ссылку' },
    'auth.backToLogin': { uz: '← Kirish sahifasiga qaytish', en: '← Back to sign in', ru: '← Назад ко входу' },
    'auth.resetTitle': { uz: "Yangi parol o'rnating", en: 'Set a new password', ru: 'Установите новый пароль' },
    'auth.resetSub': { uz: "Xavfsiz yangi parol tanlang. Kamida 8 belgi bo'lsin.", en: 'Choose a secure new password of at least 8 characters.', ru: 'Выберите надёжный пароль не короче 8 символов.' },
    'auth.newPassword': { uz: 'Yangi parol', en: 'New password', ru: 'Новый пароль' },
    'auth.savePassword': { uz: 'Parolni yangilash', en: 'Update password', ru: 'Обновить пароль' },
    'auth.resetInvalid': { uz: "Havola yaroqsiz yoki muddati o'tgan. Iltimos, qaytadan so'rov yuboring.", en: 'This link is invalid or has expired. Please request a new one.', ru: 'Ссылка недействительна или истекла. Запросите новую.' },
    'auth.openReset': { uz: "Yangi parol o'rnatish", en: 'Set a new password', ru: 'Установить новый пароль' },

    'footer.tagline': { uz: "Kitoblarni kashf eting, o'qing va mualliflar bilan bevosita suhbatlashing.", en: 'Discover, read and talk directly to authors.', ru: 'Открывайте, читайте книги и общайтесь с авторами.' },
    'footer.pages': { uz: 'Sahifalar', en: 'Pages', ru: 'Страницы' },
    'footer.help': { uz: 'Yordam', en: 'Help', ru: 'Помощь' },
    'footer.about': { uz: 'BOOKVERSE', en: 'BOOKVERSE', ru: 'BOOKVERSE' },
    'footer.aboutText': { uz: "Har bir kitob — yangi dunyo. O'zbek kitobxonlari uchun yaratilgan platforma.", en: 'Every book is a new world. A platform made for Uzbek readers.', ru: 'Каждая книга — новый мир. Платформа для читателей Узбекистана.' },
    'footer.popular': { uz: 'Eng mashhur kitoblar', en: 'Most popular books', ru: 'Самые популярные книги' },
    'footer.new': { uz: 'Yangi kitoblar', en: 'New books', ru: 'Новые книги' },
    'footer.messages': { uz: 'Xabarlar', en: 'Messages', ru: 'Сообщения' },
    'footer.rights': { uz: 'Barcha huquqlar himoyalangan.', en: 'All rights reserved.', ru: 'Все права защищены.' },
    'footer.booksLine': { uz: 'Kitoblar bilan to\'la dunyo', en: 'A world full of books', ru: 'Мир, полный книг' },

    'home.eyebrow': { uz: '◆ Har bir kitob — yangi dunyo', en: '◆ Every book is a new world', ru: '◆ Каждая книга — новый мир' },
    'home.titleA': { uz: 'Kitoblar dunyosini', en: 'Discover the world of', ru: 'Откройте мир' },
    'home.titleB': { uz: 'kashf eting', en: 'books', ru: 'книг' },
    'home.subtitle': { uz: "Minglab kitoblar, turli janrlar va mualliflar bilan bevosita suhbat. Sevimli kitobingizni toping va bugundan o'qishni boshlang.", en: 'Thousands of books, every genre and direct conversations with authors. Find your favourite and start reading today.', ru: 'Тысячи книг, разные жанры и общение с авторами. Найдите любимую книгу и начните читать сегодня.' },
    'home.searchPlaceholder': { uz: 'Kitob nomi, muallif yoki mavzu...', en: 'Title, author or topic...', ru: 'Название, автор или тема...' },
    'home.statBooks': { uz: 'Kitoblar', en: 'Books', ru: 'Книги' },
    'home.statAuthors': { uz: 'Mualliflar', en: 'Authors', ru: 'Авторы' },
    'home.statDiscoveries': { uz: 'Kashfiyotlar', en: 'Discoveries', ru: 'Открытия' },
    'home.catEyebrow': { uz: 'Kategoriyalar', en: 'Categories', ru: 'Категории' },
    'home.catTitle': { uz: "Qiziqishlaringiz bo'yicha tanlang", en: 'Choose by your interests', ru: 'Выберите по интересам' },
    'home.catSubtitle': { uz: "O'zingiz yoqtirgan janrni toping", en: 'Find the genre you love', ru: 'Найдите любимый жанр' },
    'home.allBooks': { uz: 'Barcha kitoblar', en: 'All books', ru: 'Все книги' },
    'home.forYou': { uz: 'Siz uchun', en: 'For you', ru: 'Для вас' },
    'home.continueTitle': { uz: 'Davom etayotgan o\'qishlar', en: 'Continue reading', ru: 'Продолжить чтение' },
    'home.continueSub': { uz: 'O\'qishni davom ettiring', en: 'Pick up where you left off', ru: 'Продолжайте с того места' },
    'home.popEyebrow': { uz: 'Eng mashhurlar', en: 'Most popular', ru: 'Популярное' },
    'home.popTitle': { uz: 'Kitobxonlarning sevimlilari', en: 'Reader favourites', ru: 'Выбор читателей' },
    'home.popSub': { uz: "Eng ko'p o'qilgan va sevilgan kitoblar", en: 'The most read and loved books', ru: 'Самые читаемые и любимые книги' },
    'home.viewAll': { uz: "Hammasini ko'rish", en: 'View all', ru: 'Смотреть все' },
    'home.newEyebrow': { uz: 'Yangi qo\'shilganlar', en: 'Recently added', ru: 'Новинки' },
    'home.newTitle': { uz: 'Yangi kitoblar', en: 'New books', ru: 'Новые книги' },
    'home.newSub': { uz: 'Kutubxonaga yangi kelgan asarlar', en: 'Fresh arrivals in the library', ru: 'Новые поступления в библиотеке' },
    'home.community': { uz: 'BOOKVERSE hamjamiyati', en: 'BOOKVERSE community', ru: 'Сообщество BOOKVERSE' },
    'home.shareTitle': { uz: "O'zingizning kitobingizni ulashing", en: 'Share your own book', ru: 'Поделитесь своей книгой' },
    'home.shareSub': { uz: "Asaringizni yuklang, o'quvchilar bilan ulashing va ularning fikrlarini bevosita oling.", en: 'Upload your work, share it with readers and get their feedback directly.', ru: 'Загрузите произведение, поделитесь с читателями и получайте отзывы напрямую.' },

    'library.eyebrow': { uz: 'Kutubxona', en: 'Library', ru: 'Библиотека' },
    'library.title': { uz: 'Kitoblarni kashf eting', en: 'Discover books', ru: 'Откройте книги' },
    'library.subtitle': { uz: "Qidirish, filtrlash va o'zingizga yoqqan kitobni toping", en: 'Search, filter and find the book you love', ru: 'Ищите, фильтруйте и находите любимую книгу' },
    'library.searchPlaceholder': { uz: 'Kitob yoki muallif nomi...', en: 'Book or author name...', ru: 'Название книги или автора...' },
    'library.category': { uz: 'Kategoriya', en: 'Category', ru: 'Категория' },
    'library.author': { uz: 'Muallif', en: 'Author', ru: 'Автор' },
    'library.authorPlaceholder': { uz: "Muallif nomi bo'yicha filtrlash", en: 'Filter by author name', ru: 'Фильтр по автору' },
    'library.sort': { uz: 'Tartiblash', en: 'Sort by', ru: 'Сортировка' },
    'library.sortNewest': { uz: 'Eng yangilari', en: 'Newest', ru: 'Новейшие' },
    'library.sortPopular': { uz: 'Eng mashhurlari', en: 'Most popular', ru: 'Популярные' },
    'library.sortTitle': { uz: 'Nom bo\'yicha (A–Z)', en: 'Title (A–Z)', ru: 'По названию (А–Я)' },
    'library.loading': { uz: 'Kitoblar yuklanmoqda...', en: 'Loading books...', ru: 'Загрузка книг...' },
    'library.perPage': { uz: 'Sahifada', en: 'Per page', ru: 'На странице' },
    'library.all': { uz: 'Barchasi', en: 'All', ru: 'Все' },
    'library.totalA': { uz: 'Jami', en: 'Total', ru: 'Всего' },
    'library.totalB': { uz: 'ta kitob topildi', en: 'books found', ru: 'книг найдено' },
    'library.searchLabel': { uz: 'Qidiruv:', en: 'Search:', ru: 'Поиск:' },
    'library.activeFilters': { uz: 'Faol filtrlar', en: 'Active filters', ru: 'Активные фильтры' },
    'library.clear': { uz: 'Tozalash', en: 'Clear', ru: 'Сбросить' },
    'library.clearFilters': { uz: 'Filtrlarni tozalash', en: 'Clear filters', ru: 'Сбросить фильтры' },
    'library.nothing': { uz: 'Hech narsa topilmadi', en: 'Nothing found', ru: 'Ничего не найдено' },
    'library.nothingSub': { uz: "Qidiruv yoki filtrlaringizni o'zgartirib ko'ring.", en: 'Try changing your search or filters.', ru: 'Попробуйте изменить поиск или фильтры.' },
    'library.connectionError': { uz: 'Server bilan aloqa uzildi.', en: 'Connection to the server was lost.', ru: 'Связь с сервером потеряна.' },
    'library.dataError': { uz: "Ma'lumot yuklanmadi", en: 'Could not load data', ru: 'Не удалось загрузить данные' },

    'book.free': { uz: 'Bepul', en: 'Free', ru: 'Бесплатно' },
    'book.paid': { uz: 'Pullik', en: 'Paid', ru: 'Платно' },
    'book.views': { uz: "ko'rish", en: 'views', ru: 'просмотров' },
    'book.author': { uz: 'Muallif', en: 'Author', ru: 'Автор' },
    'book.favoriteAdd': { uz: "Sevimlilarga qo'shish", en: 'Add to favourites', ru: 'В избранное' },
    'book.favoriteRemove': { uz: "Sevimlilardan o'chirish", en: 'Remove from favourites', ru: 'Убрать из избранного' },
    'book.favMarked': { uz: "Sevimlilarga qo'shilgan", en: 'Added to favourites', ru: 'Добавлено в избранное' },
    'book.favToastAdd': { uz: "Kitob sevimlilarga qo'shildi", en: 'Book added to favourites', ru: 'Книга добавлена в избранное' },
    'book.favToastRemove': { uz: "Kitob sevimlilardan o'chirildi", en: 'Book removed from favourites', ru: 'Книга убрана из избранного' },
    'book.noCategories': { uz: "Kategoriyalar hozircha yo'q", en: 'No categories yet', ru: 'Категорий пока нет' },
    'book.catError': { uz: 'Kategoriyalar yuklanmadi', en: 'Could not load categories', ru: 'Не удалось загрузить категории' },
    'book.noBooks': { uz: 'Kitoblar topilmadi', en: 'No books found', ru: 'Книги не найдены' },
    'book.noBooksSub': { uz: "Bu bo'limda hozircha kitoblar yo'q.", en: 'There are no books in this section yet.', ru: 'В этом разделе пока нет книг.' },
    'book.loadError': { uz: 'Kitoblar yuklanmadi', en: 'Could not load books', ru: 'Не удалось загрузить книги' },
    'book.retry': { uz: "Keyinroq qayta urinib ko'ring.", en: 'Please try again later.', ru: 'Попробуйте позже.' },
    'book.read': { uz: "O'qish", en: 'Read', ru: 'Читать' },
    'book.detailsLink': { uz: 'Tafsilotlar', en: 'Details', ru: 'Подробнее' },
    'book.about': { uz: 'Kitob haqida', en: 'About the book', ru: 'О книге' },
    'book.categories': { uz: 'Kategoriyalar', en: 'Categories', ru: 'Категории' },
    'book.files': { uz: 'Fayllar', en: 'Files', ru: 'Файлы' },
    'book.download': { uz: 'Yuklab olish', en: 'Download', ru: 'Скачать' },
    'book.reviews': { uz: 'Sharhlar', en: 'Reviews', ru: 'Отзывы' },
    'book.similar': { uz: "O'xshash kitoblar", en: 'Similar books', ru: 'Похожие книги' },
    'book.writeReview': { uz: 'Sharh yozish', en: 'Write a review', ru: 'Написать отзыв' },
    'book.submit': { uz: 'Yuborish', en: 'Submit', ru: 'Отправить' },
    'book.noReviews': { uz: 'Hali sharhlar yo\'q', en: 'No reviews yet', ru: 'Отзывов пока нет' },

    'detail.notSpecified': { uz: 'Kitob ko\'rsatilmadi', en: 'No book selected', ru: 'Книга не выбрана' },
    'detail.badSlug': { uz: 'Kitob nomi noto\'g\'ri.', en: 'The book link is incorrect.', ru: 'Неверная ссылка на книгу.' },
    'detail.chooseAnother': { uz: 'Boshqa kitobni tanlang.', en: 'Choose another book.', ru: 'Выберите другую книгу.' },
    'detail.notFound': { uz: 'Kitob topilmadi', en: 'Book not found', ru: 'Книга не найдена' },
    'detail.toLibrary': { uz: 'Kutubxonaga o\'tish', en: 'Go to library', ru: 'В библиотеку' },
    'detail.noFiles': { uz: 'Bu kitob uchun fayllar hozircha yuklanmagan.', en: 'No files have been uploaded for this book yet.', ru: 'Файлы этой книги пока не загружены.' },
    'detail.read': { uz: 'O\'qish', en: 'Read', ru: 'Читать' },
    'detail.download': { uz: 'Yuklab olish', en: 'Download', ru: 'Скачать' },
    'detail.downloadLogin': { uz: "Yuklab olish (kirish)", en: 'Download (sign in)', ru: 'Скачать (войти)' },
    'detail.author': { uz: 'Muallif', en: 'Author', ru: 'Автор' },
    'detail.unknown': { uz: 'Noma\'lum', en: 'Unknown', ru: 'Неизвестно' },
    'detail.details': { uz: 'Kitob tafsilotlari', en: 'Book details', ru: 'О книге' },
    'detail.ratings': { uz: 'ta baho', en: 'ratings', ru: 'оценок' },
    'detail.views': { uz: 'ko\'rish', en: 'views', ru: 'просмотров' },
    'detail.downloads': { uz: 'yuklash', en: 'downloads', ru: 'загрузок' },
    'detail.free': { uz: 'Bepul', en: 'Free', ru: 'Бесплатно' },
    'detail.currency': { uz: 'so\'m', en: 'UZS', ru: 'сум' },
    'detail.startReading': { uz: 'O\'qishni boshlash', en: 'Start reading', ru: 'Начать чтение' },
    'detail.favAdded': { uz: 'Sevimlilarga qo\'shilgan', en: 'In favourites', ru: 'В избранном' },
    'detail.favAdd': { uz: 'Sevimlilarga qo\'shish', en: 'Add to favourites', ru: 'В избранное' },
    'detail.messageAuthor': { uz: 'Muallifga yozish', en: 'Message the author', ru: 'Написать автору' },
    'detail.report': { uz: 'Shikoyat qilish', en: 'Report', ru: 'Пожаловаться' },
    'detail.about': { uz: 'Kitob haqida', en: 'About the book', ru: 'О книге' },
    'detail.noDescription': { uz: 'Tavsif mavjud emas.', en: 'No description available.', ru: 'Описание отсутствует.' },
    'detail.images': { uz: 'Rasmlar', en: 'Images', ru: 'Изображения' },
    'detail.files': { uz: 'Fayllar', en: 'Files', ru: 'Файлы' },
    'detail.reviews': { uz: 'Sharhlar', en: 'Reviews', ru: 'Отзывы' },
    'detail.noReviewsYet': { uz: 'Hozircha sharhlar yo\'q. Birinchi bo\'lib fikr bildiring!', en: 'No reviews yet. Be the first to share your thoughts!', ru: 'Отзывов пока нет. Будьте первым!' },
    'detail.yourThought': { uz: 'Fikringizni yozing', en: 'Write your thoughts', ru: 'Напишите отзыв' },
    'detail.reviewPlaceholder': { uz: 'Kitob haqida nima deb o\'ylaysiz?', en: 'What do you think of this book?', ru: 'Что вы думаете об этой книге?' },
    'detail.addReview': { uz: 'Sharh qo\'shish', en: 'Add review', ru: 'Добавить отзыв' },
    'detail.loginToReview': { uz: 'Sharh yozish uchun', en: 'To write a review,', ru: 'Чтобы написать отзыв,' },
    'detail.signIn': { uz: 'tizimga kiring', en: 'sign in', ru: 'войдите' },
    'detail.reviewAdded': { uz: 'Sharhingiz qo\'shildi', en: 'Your review was added', ru: 'Отзыв добавлен' },
    'detail.reasonPrompt': { uz: 'Shikoyat sababini yozing:', en: 'Please enter a reason:', ru: 'Укажите причину:' },
    'detail.reportSent': { uz: 'Shikoyatingiz yuborildi. Rahmat!', en: 'Your report was sent. Thank you!', ru: 'Жалоба отправлена. Спасибо!' },
    'detail.reader': { uz: 'Kitobxon', en: 'Reader', ru: 'Читатель' },

    'chat.conversations': { uz: 'Suhbatlar', en: 'Conversations', ru: 'Диалоги' },
    'chat.online': { uz: 'online', en: 'online', ru: 'в сети' },
    'chat.lastSeen': { uz: "oxirgi marta ko'rilgan", en: 'last seen', ru: 'был(а) в сети' },
    'chat.today': { uz: 'bugun', en: 'today', ru: 'сегодня' },
    'chat.yesterday': { uz: 'kecha', en: 'yesterday', ru: 'вчера' },
    'chat.unknown': { uz: "noma'lum", en: 'unknown', ru: 'неизвестно' },
    'chat.sent': { uz: 'Yuborildi', en: 'Sent', ru: 'Отправлено' },
    'chat.read': { uz: "O'qildi", en: 'Read', ru: 'Прочитано' },
    'chat.writePlaceholder': { uz: 'Xabar yozing...', en: 'Type a message...', ru: 'Написать сообщение...' },
    'chat.send': { uz: 'Yuborish', en: 'Send', ru: 'Отправить' },
    'chat.block': { uz: 'Bloklash', en: 'Block', ru: 'Заблокировать' },
    'chat.unblock': { uz: 'Blokdan chiqarish', en: 'Unblock', ru: 'Разблокировать' },
    'chat.blockedList': { uz: 'Bloklanganlar', en: 'Blocked users', ru: 'Заблокированные' },
    'chat.noBlocked': { uz: "Hozircha bloklangan foydalanuvchi yo'q", en: 'No blocked users yet', ru: 'Пока нет заблокированных' },
    'chat.blockedByMe': { uz: 'Siz bu foydalanuvchini blokladingiz', en: 'You blocked this user', ru: 'Вы заблокировали этого пользователя' },
    'chat.blockedByOther': { uz: 'Bu foydalanuvchi sizni bloklagan', en: 'This user has blocked you', ru: 'Этот пользователь заблокировал вас' },
    'chat.blockedToast': { uz: 'Foydalanuvchi bloklandi', en: 'User blocked', ru: 'Пользователь заблокирован' },
    'chat.unblockedToast': { uz: 'Foydalanuvchi blokdan chiqarildi', en: 'User unblocked', ru: 'Пользователь разблокирован' },
    'chat.newMessage': { uz: 'Yangi xabar keldi', en: 'New message', ru: 'Новое сообщение' },
    'chat.start': { uz: 'Suhbatni boshlash', en: 'Start conversation', ru: 'Начать диалог' },
    'chat.viewBook': { uz: "Kitobni ko'rish", en: 'View book', ru: 'Открыть книгу' },
    'chat.back': { uz: 'Orqaga', en: 'Back', ru: 'Назад' },
    'chat.deleteChat': { uz: 'Suhbatni o\'chirish', en: 'Delete chat', ru: 'Удалить чат' },
    'chat.deleteConfirm': { uz: 'Bu suhbat faqat siz uchun o\'chiriladi. Davom etilsinmi?', en: 'This chat will be deleted only for you. Continue?', ru: 'Чат будет удалён только для вас. Продолжить?' },
    'chat.deletedToast': { uz: 'Suhbat o\'chirildi', en: 'Chat deleted', ru: 'Чат удалён' },

    'continue.click': { uz: 'Davom etish uchun bosing', en: 'Tap to continue', ru: 'Нажмите, чтобы продолжить' },
    'continue.read': { uz: 'o\'qilgan', en: 'read', ru: 'прочитано' },

    'misc.loading': { uz: 'Yuklanmoqda...', en: 'Loading...', ru: 'Загрузка...' },
    'misc.save': { uz: 'Saqlash', en: 'Save', ru: 'Сохранить' },
    'misc.cancel': { uz: 'Bekor qilish', en: 'Cancel', ru: 'Отмена' },
    'misc.delete': { uz: "O'chirish", en: 'Delete', ru: 'Удалить' },
    'misc.edit': { uz: 'Tahrirlash', en: 'Edit', ru: 'Изменить' },
    'misc.back': { uz: 'Orqaga', en: 'Back', ru: 'Назад' },
    'misc.close': { uz: 'Yopish', en: 'Close', ru: 'Закрыть' },
    'misc.more': { uz: "Ko'proq", en: 'More', ru: 'Ещё' },
    'misc.category': { uz: 'Kategoriya', en: 'Category', ru: 'Категория' }
  };

  var CATEGORY = {
    fiction: { en: 'Fiction', ru: 'Художественная литература' },
    fantasy: { en: 'Fantasy', ru: 'Фэнтези' },
    detective: { en: 'Detective', ru: 'Детектив' },
    romance: { en: 'Romance', ru: 'Романтика' },
    'short-stories': { en: 'Short stories', ru: 'Рассказы и новеллы' },
    poetry: { en: 'Poetry', ru: 'Поэзия' },
    children: { en: "Children's books", ru: 'Детская литература' },
    history: { en: 'History', ru: 'История' },
    biography: { en: 'Biography', ru: 'Биография' },
    science: { en: 'Science', ru: 'Наука' },
    technology: { en: 'Technology', ru: 'Технологии' },
    psychology: { en: 'Psychology', ru: 'Психология' },
    economics: { en: 'Economics', ru: 'Экономика' },
    philosophy: { en: 'Philosophy', ru: 'Философия' },
    religion: { en: 'Religion', ru: 'Религия' },
    health: { en: 'Health & lifestyle', ru: 'Здоровье и образ жизни' },
    linguistics: { en: 'Language & literature', ru: 'Язык и литература' },
    art: { en: 'Art', ru: 'Искусство' }
  };

  // Exact-text fallback so dynamically rendered strings are translated too.
  var PLAIN = {};
  Object.keys(TEXT).forEach(function (key) {
    var uz = TEXT[key].uz;
    if (!PLAIN[uz]) PLAIN[uz] = key;
  });

  function get() { return current; }

  function t(key) {
    var entry = TEXT[key];
    if (!entry) return key;
    return entry[current] || entry.uz;
  }

  function category(slug, name) {
    var entry = CATEGORY[slug];
    return (entry && entry[current]) || name || slug || '';
  }

  function set(lang) {
    current = lang === 'en' || lang === 'ru' ? lang : 'uz';
    try { localStorage.setItem(LANG_KEY, current); } catch (e) { /* ignore */ }
    document.documentElement.setAttribute('lang', current);
    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      var active = btn.getAttribute('data-lang-btn') === current;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    apply(document);
    document.dispatchEvent(new CustomEvent('bv:lang', { detail: { lang: current } }));
  }

  function apply(root) {
    root = root || document;
    root.querySelectorAll('[data-i18n]').forEach(function (el) {
      var value = t(el.getAttribute('data-i18n'));
      if (el.textContent !== value) el.textContent = value;
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    root.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    });
    if (current !== 'uz') {
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach(function (node) {
        var parent = node.parentElement;
        if (!parent || parent.closest('script,style,[data-i18n]')) return;
        var trimmed = (node.nodeValue || '').trim();
        var key = PLAIN[trimmed];
        if (key && t(key) !== trimmed) node.nodeValue = node.nodeValue.replace(trimmed, t(key));
      });
    }
  }

  try { current = localStorage.getItem(LANG_KEY) || 'uz'; } catch (e) { /* ignore */ }
  if (current !== 'en' && current !== 'ru' && current !== 'uz') current = 'uz';
  document.documentElement.setAttribute('lang', current);

  window.BVI18n = { t: t, category: category, set: set, get: get, apply: apply };

  set(current);
})();
