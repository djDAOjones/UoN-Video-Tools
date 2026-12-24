/**
 * The names a browser files the Finisher's working files under, for
 * `../../../shared/media/opfs.ts`. Never change either: a new directory name
 * orphans what a person has stored, and a new lock prefix lets one tab's sweep
 * remove a job another tab, still on the old name, is running (VH-35).
 */
export const JOB_STORE = {
  /** Every job's scratch lives under this one directory, so a sweep knows where to look. */
  rootDirectory: 'uon-video-helper-jobs',
  /** What a job's lock is called before its directory's name. */
  lockPrefix: 'opfs-job:',
} as const
