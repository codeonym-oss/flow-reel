// Whether nobody answers a run's interrupts: `--unattended`, or FLOW_REEL_UNATTENDED=1 for CI (GH-224 decision 003).
export const unattended = (flag: boolean | undefined): boolean => flag === true || process.env.FLOW_REEL_UNATTENDED === "1";
