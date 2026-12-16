/** A Bible translation the Devotionals are presented in. */
export type Version = 'KJV' | 'NIV';

/** One of a Day's two portions: the Morning or the Evening. */
export interface Devotional {
  heading: string;
  text: string;
  references: string;
}

/** The content for one calendar date, e.g. "January 1". */
export interface Day {
  date: string;
  morning: Devotional;
  evening: Devotional;
}
