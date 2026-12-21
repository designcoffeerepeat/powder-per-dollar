// The three best "top to bottom" ski run videos on YouTube for each resort: full runs from the top
// of the mountain to the base, picked by views among titles that name the resort and say "top to
// bottom". Each video was checked live and public in December 2026. Resorts with no such video
// are left out on purpose; their page links to a YouTube search instead.
export interface RunVideo {
  id: string; // YouTube video id
  title: string;
  channel: string;
}

export const RUN_VIDEOS: Record<string, RunVideo[]> = {
};
