/**
 * Shared bikes differ by region: each city that runs public bikes gives them its own name, app and rules,
 * and many places have only app-based e-bikes or rental shops. Seoul's Ttareungyi is the worked example.
 */
import type { Area } from './types';

export interface BikeInfo {
  /** the question in the mission (English; Korean via ko-text) */
  q: string;
  /** feedback for the right answer */
  ok: string;
}

const SAFE = 'Use the bike paths, ride on the right and wear a helmet';
export const BIKE_OK = SAFE;

/** Region-specific bike question for the generated missions. */
export const BIKES: Record<Area, BikeInfo> = {
  seoul: {
    q: 'You rent a Ttareungyi – Seoul\'s green public bike – in the Seoul Bike app (1-hour pass ₩1,000).',
    ok: 'Safe and fun. Return it at any Ttareungyi station – after the hour it costs ₩200 per extra 5 minutes.',
  },
  incheon: {
    q: 'Incheon has no single city-wide public bike, so you rent an app-based shared e-bike near the park.',
    ok: 'Safe and fun. App e-bikes charge by the minute – park only in the allowed zone shown in the app.',
  },
  gyeonggi: {
    q: 'Each Gyeonggi city has its own bike system (Ansan calls it "Pedalro"); here you rent an app-based shared e-bike.',
    ok: 'Safe and fun. Check the parking zone in the app before you end the ride – fees apply outside it.',
  },
  chungcheong: {
    q: 'Chungcheong\'s public bikes have local names – "Tashu" in Daejeon, "Eoulling" in Sejong; in other towns you rent from a shop. You rent a bike for the afternoon.',
    ok: 'Safe and fun. Each system has its own app and rules – return the bike to a station of the same system, or to the shop.',
  },
  gangwon: {
    q: 'There is no city-wide public bike here, so you rent a bike from a riverside or beach rental shop.',
    ok: 'Safe and fun. Rental shops keep an ID or a deposit – bring it back before closing time.',
  },
  jeolla: {
    q: 'Gwangju\'s public bike is called "Tarangkke"; other Jeolla towns have their own or rental shops. You rent one for the afternoon.',
    ok: 'Safe and fun. Check the app or the station screen for the time limit – extra time costs extra.',
  },
  gyeongsang: {
    q: 'Changwon\'s public bike is "Nubija", while Busan relies on rental shops and app e-bikes. You rent a bike for the riverside path.',
    ok: 'Safe and fun. Return it where you rented it (or to a station of the same system) to avoid a fee.',
  },
  jeju: {
    q: 'Jeju has no dock-based public bike, so you rent a bike or an e-bike from a rental shop by the coast road.',
    ok: 'Safe and fun. Jeju\'s coastal wind is strong – plan shorter legs and bring it back before dark.',
  },
};
