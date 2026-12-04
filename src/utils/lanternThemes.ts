export interface LanternTheme {
  name: string;
  top: string;
  mid: string;
  bottom: string;
  stroke: string;
  rib: string;
  rim: string;
  halo: string;
}

export const LANTERN_THEMES: LanternTheme[] = [
  {
    name: 'amber-gold',
    top: '#FFF9E2',
    mid: '#FAD28C',
    bottom: '#E38F4C',
    stroke: '#C8783A',
    rib: '#E8A55E',
    rim: '#A9612A',
    halo: 'rgba(255, 221, 150, 0.28)',
  },
  {
    name: 'blush-rose',
    top: '#FFF1F5',
    mid: '#F8B7C8',
    bottom: '#DF6D8B',
    stroke: '#C24D6C',
    rib: '#E88AA3',
    rim: '#9E3755',
    halo: 'rgba(248, 183, 200, 0.28)',
  },
  {
    name: 'peach-coral',
    top: '#FFF4EC',
    mid: '#FCC5A2',
    bottom: '#E6865E',
    stroke: '#C96943',
    rib: '#EE9E7A',
    rim: '#A34D2B',
    halo: 'rgba(252, 197, 162, 0.28)',
  },
  {
    name: 'soft-lavender',
    top: '#F9F3FF',
    mid: '#DBC3F5',
    bottom: '#A882D6',
    stroke: '#8963B8',
    rib: '#BC9CE3',
    rim: '#6D4A99',
    halo: 'rgba(219, 195, 245, 0.26)',
  },
  {
    name: 'sage-celadon',
    top: '#F2FBF4',
    mid: '#C5E3CB',
    bottom: '#84B591',
    stroke: '#649470',
    rib: '#9BC8A6',
    rim: '#4C7857',
    halo: 'rgba(197, 227, 203, 0.26)',
  },
  {
    name: 'ruby-crimson',
    top: '#FFEDF1',
    mid: '#F097AC',
    bottom: '#C74264',
    stroke: '#A32A4A',
    rib: '#D96483',
    rim: '#821B37',
    halo: 'rgba(240, 151, 172, 0.28)',
  },
];

export interface SentBlessingReceipt {
  id: string;
  text: string;
  sender: string;
  colorIndex: number;
  createdAtMs: number;
}
