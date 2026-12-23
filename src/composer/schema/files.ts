// The files a run's phases leave in their results, for the phases that read them.
/** The capture: one picture for each frame that changed, named by its number. */
export const CAPTURE_DIR = "capture";
export const CUES_FILE = "cues.json";
export const VOICED_FILE = "voice.json";
export const PLAN_FILE = "plan.json";
export const VIDEO_FILE = "video.mp4";
export const RENDERED_FILE = "render.json";
/** What a check leaves (GH-168 decision 002). */
export const STEPS_FILE = "steps.json";
/** One small picture per step, in the record result (GH-139 decision 003). */
export const STEP_PICTURES_DIR = "steps";
export const stepPictureFile = (index: number): string => `${String(index).padStart(3, "0")}.jpg`;
/** What the app showed as a step failed (GH-170): a folder a failed record or check leaves, which its run keeps. */
export const FAILED_DIR = "failed";
export const FAILED_FILE = "failed.json";
export const FAILED_PICTURE = "page.jpg";
export const GIF_FILE = "reel.gif";
/** Where the camera looks in the finished video (GH-293), which the render leaves and the reel keeps. */
export const FOCUS_FILE = "focus.json";
/** A vertical or a square reel, which a reframe leaves (GH-294). */
export const reframedFile = (shape: "vertical" | "square"): string => `reel.${shape}.mp4`;
/** What a voice sent back, kept in the run's own folder of that name (GH-196 decision 001). */
export const SPOKEN_DIR = "spoken";
export const spokenFiles = (index: number): { audio: string; about: string } =>
  ({ audio: `${String(index).padStart(3, "0")}.audio`, about: `${String(index).padStart(3, "0")}.json` });
