import type { LightingId } from '../../engine/lighting';

/** One continuous shot of the guided 360° walking tour. */
export interface TourChapter {
  id: string;
  title: string;
  nativeTitle: string;
  /** Destination (scene) id this chapter plays in. */
  destId: string;
  lighting: LightingId;
  duration: number; // seconds at 1× speed
  /** Route in the destination's local frame. [x, z] walks on the ground; [x, y, z] flies. */
  path: ([number, number] | [number, number, number])[];
  fly?: boolean;
  /** Turn the camera rig toward a landmark during a time window (seconds into the chapter). */
  focus?: { from: number; to: number; target: [number, number, number] }[];
  captions: { at: number; text: string }[];
}

export interface WalkingTour {
  id: string;
  title: string;
  subtitle: string;
  chapters: TourChapter[];
}

/**
 * "Seoul — Day to Night": palaces by day, golden hour on the stone wall road, Myeongdong's neon after dark,
 * then up to N Seoul Tower. Caption facts gathered from the Korea Heritage Service, Visit Korea,
 * the Seoul Metropolitan Government and Wikipedia.
 */
export const seoulWalkingTour: WalkingTour = {
  id: 'seoul-day-to-night',
  title: 'Seoul — Day to Night',
  subtitle: '360° walking tour',
  chapters: [
    {
      id: 'gyeongbokgung',
      title: 'Gyeongbokgung Palace',
      nativeTitle: '경복궁',
      destId: 'gyeongbokgung',
      lighting: 'day',
      duration: 78,
      path: [
        [0, -86],
        [0, -42],
        [-22, -46],
        [-16, -80],
        [0, -112],
        [0, -200],
        [0, -300],
        [0, -390],
        [0, -415],
        [0, -470],
      ],
      focus: [
        { from: 0, to: 13, target: [0, 12, 0] },
        { from: 36, to: 48, target: [0, 8, -200] },
        { from: 60, to: 72, target: [0, 12, -415] },
      ],
      captions: [
        { at: 1, text: 'Geunjeongjeon, the throne hall — where Joseon kings were crowned and received foreign envoys.' },
        { at: 15, text: 'Gyeongbokgung was founded in 1395, three years after the Joseon dynasty began.' },
        { at: 30, text: 'Through Heungnyemun: most of the palace was torn down under Japanese rule; restoration began around 1990.' },
        { at: 50, text: 'Bugaksan mountain rises behind you — the palace was placed between it and Namsan.' },
        { at: 62, text: 'Gwanghwamun, the main gate, opens onto the old Street of Six Ministries.' },
      ],
    },
    {
      id: 'gwanghwamun',
      title: 'Gwanghwamun Square',
      nativeTitle: '광화문광장',
      destId: 'gyeongbokgung',
      lighting: 'day',
      duration: 72,
      path: [
        [-14, -690],
        [-15, -770],
        [-14, -860],
        [-16, -1010],
        [-10, -1090],
      ],
      focus: [
        { from: 4, to: 20, target: [0, 7, -770] },
        { from: 36, to: 54, target: [0, 15, -1010] },
      ],
      captions: [
        { at: 2, text: 'The gilded seated statue of King Sejong, who gave Korea its Hangul alphabet in 1446.' },
        { at: 22, text: 'The square opened in 2009 and was widened again in 2022, trading road lanes for trees and water.' },
        { at: 36, text: 'Admiral Yi Sun-sin has stood here since 1968 — about 17 m tall with his pedestal.' },
        { at: 52, text: 'The fountain at his feet honours the 23 battles he fought with 12 warships.' },
      ],
    },
    {
      id: 'deoksugung',
      title: 'Deoksugung Palace',
      nativeTitle: '덕수궁',
      destId: 'gyeongbokgung',
      lighting: 'golden',
      duration: 80,
      path: [
        [-28, -1500],
        [-6, -1530],
        [22, -1585],
        [50, -1680],
        [140, -1684],
        [260, -1690],
        [400, -1696],
      ],
      focus: [
        { from: 0, to: 22, target: [55, 6, -1550] },
      ],
      captions: [
        { at: 2, text: 'Daehanmun, the main gate of Deoksugung, right beside Seoul City Hall.' },
        { at: 12, text: 'The royal guard changing ceremony is held here daily except Mondays, re-created from Joseon records.' },
        { at: 30, text: 'Deoksugung Stone Wall Road: a curving, tree-lined walk that glows gold in autumn.' },
        { at: 46, text: 'Inside these walls stands Seokjojeon, a Western-style stone hall — rare among Korea’s palaces.' },
        { at: 62, text: 'Local legend says couples who walk this road together will break up. Walk it anyway.' },
      ],
    },
    {
      id: 'myeongdong',
      title: 'Myeongdong After Dark',
      nativeTitle: '명동',
      destId: 'namsan',
      lighting: 'neon',
      duration: 80,
      path: [
        [280, 1720],
        [279, 1560],
        [281, 1400],
        [280, 1260],
        [280, 1130],
      ],
      focus: [{ from: 58, to: 80, target: [0, 150, 0] }],
      captions: [
        { at: 2, text: 'Myeongdong at night: K-beauty flagships, neon signs and a lane full of food carts.' },
        { at: 18, text: 'From late afternoon the carts roll out — tteokbokki, hotteok, gyeran-ppang egg bread and candied fruit.' },
        { at: 40, text: 'Look up and around: the lane is lit floor to roof.' },
        { at: 60, text: 'Ahead, Namsan and N Seoul Tower, glowing above the city.' },
      ],
    },
    {
      id: 'tower',
      title: 'N Seoul Tower',
      nativeTitle: 'N서울타워',
      destId: 'namsan',
      lighting: 'neon',
      duration: 48,
      fly: true,
      path: [
        [280, -170, 1130],
        [220, -60, 720],
        [110, 90, 300],
        [140, 150, 40],
        [40, 152, -140],
        [-130, 150, -40],
        [-150, 170, 160],
      ],
      focus: [{ from: 0, to: 48, target: [0, 140, 0] }],
      captions: [
        { at: 2, text: 'Rising over Namsan to N Seoul Tower, first switched on as a broadcast tower in 1969.' },
        { at: 16, text: 'It opened to visitors in 1980; the light shows — and the “N” — arrived in 2005.' },
        { at: 30, text: 'The 236 m tower stands on a 243 m summit, so its tip is nearly 480 m above sea level.' },
        { at: 40, text: 'That’s Seoul, from day to night. Press Free roam to keep exploring from here.' },
      ],
    },
  ],
};
