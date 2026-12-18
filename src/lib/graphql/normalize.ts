import type { BuildPhase, BuildSequence } from "@/lib/data/build-sequence";

type RawPhase = Partial<BuildPhase> & Record<string, unknown>;

export function normalizeSequencePayload(raw: unknown): BuildSequence {
  const root = (raw ?? {}) as Record<string, unknown>;
  const data = (root.data ?? {}) as Record<string, unknown>;
  const candidate = (data.buildingBuildSequence ?? root.buildingBuildSequence ?? root) as Record<string, unknown>;

  if (!Array.isArray(candidate.phases) || candidate.phases.length === 0) {
    throw new Error("Payload must contain a non-empty phases array.");
  }

  const phases: BuildPhase[] = candidate.phases.slice(0, 6).map((value, index) => {
    const phase = (value ?? {}) as RawPhase;
    return {
      step: typeof phase.step === "number" ? phase.step : index + 1,
      key: typeof phase.key === "string" ? phase.key : `phase-${index + 1}`,
      title: typeof phase.title === "string" ? phase.title : `Phase ${index + 1}`,
      duration: typeof phase.duration === "string" ? phase.duration : `Stage ${index + 1}`,
      rangeStart:
        typeof phase.rangeStart === "number" ? phase.rangeStart : Math.round((index / 6) * 100),
      rangeEnd:
        typeof phase.rangeEnd === "number" ? phase.rangeEnd : Math.round(((index + 1) / 6) * 100),
      primarySystem:
        typeof phase.primarySystem === "string" ? phase.primarySystem : "Structural System",
      crew: typeof phase.crew === "string" ? phase.crew : "40 Specialists",
      status: typeof phase.status === "string" ? phase.status : "In Progress",
      milestone: typeof phase.milestone === "string" ? phase.milestone : "Stage inspection complete",
      summary: typeof phase.summary === "string" ? phase.summary : "Construction phase in progress.",
      callouts:
        Array.isArray(phase.callouts) && phase.callouts.length > 0
          ? phase.callouts.filter((item): item is string => typeof item === "string")
          : ["Quality inspection active"],
    };
  });

  return {
    projectId: typeof candidate.projectId === "string" ? candidate.projectId : "custom-project",
    projectName:
      typeof candidate.projectName === "string" ? candidate.projectName : "Custom Build Sequence",
    phases,
  };
}
