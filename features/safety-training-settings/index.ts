/**
 * Administration › Safety › Training (safety handoff 15 "Settings"): the
 * company's lesson catalog (`/settings/safety/training-lessons`), each
 * lesson's own page (`/company-settings/training/lessons/{uuid}`) and the
 * training rules (`/settings/safety/training-rules`).
 */
export { TrainingSettingsPage } from "./ui/training-settings-page";
export { TrainingLessonPage } from "./ui/lesson-page/training-lesson-page";
export { useTrainingLessons } from "./hooks/use-training-lessons";
export { useTrainingRules } from "./hooks/use-training-rules";
export { trainingSettingsKeys } from "./api/query-keys";
