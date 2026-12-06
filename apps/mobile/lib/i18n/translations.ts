export const mobileTranslations = {
  en: {
    // Collector tabs
    tab_collect:    'Collect',
    tab_today:      "Today",
    tab_unpaid:     'Unpaid',

    // Member tabs
    tab_home:         'Home',
    tab_payments:     'Payments',
    tab_notices:      'Notices',
    tab_donate:       'Donate',
    tab_profile:      'Profile',

    // Screen titles
    title_collect:    'Collect Payment',
    title_today:      "Today's Collections",
    title_unpaid:     'Unpaid Members',
    title_home:       'Home',
    title_payments:   'My Payments',
    title_notices:    'Notices',
    title_donate:     'Donate',
    title_profile:    'Profile',
    title_login:      'Sign In',

    // Collect screen
    col_select_member:   'Select Member',
    col_unpaid_months:   'Unpaid Months',
    col_select_all:      'Select All',
    col_deselect_all:    'Deselect All',
    col_payment_method:  'Payment Method',
    col_note:            'Note (optional)',
    col_record:          'Record Payment',
    col_recording:       'Recording…',
    col_receipt:         'View Receipt',
    col_close:           'Close',
    col_no_member:       'No member selected',
    col_no_unpaid:       'No unpaid months',
    col_cash:            'Cash',
    col_bank:            'Bank Transfer',
    col_cheque:          'Cheque',
    col_card:            'Card',

    // Unpaid screen
    unpaid_title:        'Unpaid Members',
    unpaid_months:       'months',
    unpaid_due:          'Due',
    unpaid_collect:      'Collect',
    unpaid_no_data:      'All members are up to date!',
    unpaid_loading:      'Loading…',

    // Today screen
    today_total:         'Total Collected',
    today_payments:      'payments',
    today_no_data:       'No collections today.',

    // Auth
    auth_email:         'Email',
    auth_password:      'Password',
    auth_sign_in:       'Sign In',
    auth_signing_in:    'Signing in…',

    // General
    gen_loading:        'Loading…',
    gen_refresh:        'Pull to refresh',
    gen_language:       'Language',
  },
  ta: {
    // Collector tabs
    tab_collect:    'வசூல்',
    tab_today:      'இன்று',
    tab_unpaid:     'நிலுவை',

    // Member tabs
    tab_home:         'முகப்பு',
    tab_payments:     'கொடுப்பனவுகள்',
    tab_notices:      'அறிவிப்புகள்',
    tab_donate:       'நன்கொடை',
    tab_profile:      'சுயவிவரம்',

    // Screen titles
    title_collect:    'கட்டணம் வசூல்',
    title_today:      'இன்றைய வசூல்',
    title_unpaid:     'நிலுவை உறுப்பினர்கள்',
    title_home:       'முகப்பு',
    title_payments:   'என் கொடுப்பனவுகள்',
    title_notices:    'அறிவிப்புகள்',
    title_donate:     'நன்கொடை',
    title_profile:    'சுயவிவரம்',
    title_login:      'உள்நுழைய',

    // Collect screen
    col_select_member:   'உறுப்பினரைத் தேர்வு செய்',
    col_unpaid_months:   'செலுத்தப்படாத மாதங்கள்',
    col_select_all:      'அனைத்தும் தேர்வு',
    col_deselect_all:    'தேர்வு நீக்கு',
    col_payment_method:  'கட்டண முறை',
    col_note:            'குறிப்பு (விருப்பத்தேர்வு)',
    col_record:          'கட்டணம் பதிவு செய்',
    col_recording:       'பதிவு செய்கிறது…',
    col_receipt:         'ரசீது பார்',
    col_close:           'மூடு',
    col_no_member:       'உறுப்பினர் தேர்வு செய்யப்படவில்லை',
    col_no_unpaid:       'நிலுவை மாதங்கள் இல்லை',
    col_cash:            'பணம்',
    col_bank:            'வங்கி பரிமாற்றம்',
    col_cheque:          'காசோலை',
    col_card:            'கார்டு',

    // Unpaid screen
    unpaid_title:        'நிலுவை உறுப்பினர்கள்',
    unpaid_months:       'மாதங்கள்',
    unpaid_due:          'நிலுவை',
    unpaid_collect:      'வசூல்',
    unpaid_no_data:      'அனைத்து உறுப்பினர்களும் புதுப்பித்த நிலையில் உள்ளனர்!',
    unpaid_loading:      'ஏற்றுகிறது…',

    // Today screen
    today_total:         'மொத்த வசூல்',
    today_payments:      'கொடுப்பனவுகள்',
    today_no_data:       'இன்று வசூல் இல்லை.',

    // Auth
    auth_email:         'மின்னஞ்சல்',
    auth_password:      'கடவுச்சொல்',
    auth_sign_in:       'உள்நுழை',
    auth_signing_in:    'உள்நுழைகிறது…',

    // General
    gen_loading:        'ஏற்றுகிறது…',
    gen_refresh:        'புதுப்பிக்க இழுக்கவும்',
    gen_language:       'மொழி',
  },
} as const

export type MobileLang = keyof typeof mobileTranslations
export type MobileTranslationKey = keyof typeof mobileTranslations['en']
