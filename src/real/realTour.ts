import { seoulWalkingTour } from '../tours/south-korea/walkingTour';

/**
 * The Seoul walking tour on real imagery: each chapter starts at a real Street View location and
 * steps forward along Google's linked panoramas, like a 360° walking video.
 */
export interface RealChapter {
  id: string;
  title: string;
  nativeTitle: string;
  destId: string;
  lat: number;
  lon: number;
  heading: number;
  steps: number;
  captions: string[];
}

const caps = (id: string) => seoulWalkingTour.chapters.find((c) => c.id === id)?.captions.map((c) => c.text) ?? [];

export const REAL_TOUR: RealChapter[] = [
  { id: 'gyeongbokgung', title: 'Gyeongbokgung Palace', nativeTitle: '경복궁', destId: 'gyeongbokgung', lat: 37.5781, lon: 126.977, heading: 180, steps: 14, captions: caps('gyeongbokgung') },
  { id: 'gwanghwamun', title: 'Gwanghwamun Square', nativeTitle: '광화문광장', destId: 'gyeongbokgung', lat: 37.5741, lon: 126.9769, heading: 180, steps: 16, captions: caps('gwanghwamun') },
  { id: 'deoksugung', title: 'Deoksugung Stone Wall Road', nativeTitle: '덕수궁 돌담길', destId: 'gyeongbokgung', lat: 37.5652, lon: 126.9752, heading: 270, steps: 14, captions: caps('deoksugung') },
  { id: 'myeongdong', title: 'Myeongdong Street', nativeTitle: '명동', destId: 'namsan', lat: 37.5636, lon: 126.9858, heading: 180, steps: 14, captions: caps('myeongdong') },
  { id: 'tower', title: 'N Seoul Tower', nativeTitle: 'N서울타워', destId: 'namsan', lat: 37.5513, lon: 126.9879, heading: 60, steps: 6, captions: caps('tower') },
];

/** Other 360° tour sites for the same places (opened in a new tab; their imagery stays on their sites). */
export const MORE_TOURS = [
  { label: 'Korea 360 View', url: 'https://topo360vr.com/en/', note: 'Myeong-dong, Namsan & N Tower, City Hall, Bukchon, Changdeokgung, Seongsan Ilchulbong…' },
  { label: 'TrueVirtualTours — Seoul', url: 'https://truevirtualtours.com/tour/seul', note: '6 panoramas of Seoul' },
];
