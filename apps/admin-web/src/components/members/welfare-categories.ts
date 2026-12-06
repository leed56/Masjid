export const WELFARE_CATEGORIES = [
  {
    value:       'sister_under_care',
    label:       'Sister Under Care',
    description: 'Sister without a husband or male guardian — may need priority support & home visits',
    icon:        '🤲',
    color:       '#7c3aed',
    badge:       { bg: '#f3e8ff', text: '#6d28d9' },
  },
  {
    value:       'yateem_fatherless',
    label:       'Yateem — Father Absent',
    description: 'Child whose father has passed away or is absent — qualifies for yateem welfare',
    icon:        '🌙',
    color:       '#b45309',
    badge:       { bg: '#fef3c7', text: '#92400e' },
  },
  {
    value:       'yateem_orphan',
    label:       'Yateem — Both Parents',
    description: 'Child who has lost both parents — highest priority for masjid welfare support',
    icon:        '🌙',
    color:       '#dc2626',
    badge:       { bg: '#fee2e2', text: '#991b1b' },
  },
  {
    value:       'special_needs',
    label:       'Differently Abled',
    description: 'Member with physical, visual, hearing, or cognitive needs — may need accessible services',
    icon:        '💙',
    color:       '#0369a1',
    badge:       { bg: '#e0f2fe', text: '#0369a1' },
  },
] as const

export type WelfareCategory = typeof WELFARE_CATEGORIES[number]['value']
