export type BuildPhase = {
  step: number;
  key: string;
  title: string;
  duration: string;
  rangeStart: number;
  rangeEnd: number;
  primarySystem: string;
  crew: string;
  status: string;
  milestone: string;
  summary: string;
  callouts: string[];
};

export type BuildSequence = {
  projectId: string;
  projectName: string;
  phases: BuildPhase[];
};

export const fallbackBuildSequence: BuildSequence = {
  projectId: "bc-tower-01",
  projectName: "BuildCraft Commercial Tower",
  phases: [
    {
      step: 1,
      key: "excavation",
      title: "Site Prep & Excavation",
      duration: "Weeks 1–3",
      rangeStart: 0,
      rangeEnd: 16,
      primarySystem: "Secant Pile Shoring",
      crew: "42 Specialists",
      status: "Excavating",
      milestone: "Subgrade sign-off & dewatering verification",
      summary:
        "Clearing, laser grading, perimeter safety fencing, shoring installation, and deep excavation to establish a stable subterranean footprint.",
      callouts: [
        "Laser-guided cut to -6.5m datum",
        "Perimeter dewatering wells active",
        "Soil bearing capacity verified at 320 kPa",
      ],
    },
    {
      step: 2,
      key: "footings",
      title: "Foundation & Footings",
      duration: "Weeks 4–7",
      rangeStart: 16,
      rangeEnd: 33,
      primarySystem: "Reinforced Mat & Footings",
      crew: "58 Specialists",
      status: "Pouring Concrete",
      milestone: "12 pile caps placed & waterproofing sealed",
      summary:
        "Placement of epoxy-coated rebar cages, isolated column pile caps, and continuous concrete foundation pads with waterproofing.",
      callouts: [
        "12 reinforced concrete pile caps placed",
        "C50 low-heat pour with thermal sensors",
        "Crystalline waterproofing membrane sealed",
      ],
    },
    {
      step: 3,
      key: "structure",
      title: "Structural Frame & Steel Columns",
      duration: "Weeks 8–16",
      rangeStart: 33,
      rangeEnd: 52,
      primarySystem: "Steel Columns & Cross-Bracing",
      crew: "92 Specialists",
      status: "Erecting Steel",
      milestone: "Structural frame plumb & laser alignment sign-off",
      summary:
        "Erection of primary vertical structural steel columns and perimeter moment-resisting frames hoisted by the rotating tower crane.",
      callouts: [
        "High-strength H-beam grid assembled",
        "Tower crane anchored to site collar",
        "Plumb & laser alignment within ±2mm",
      ],
    },
    {
      step: 4,
      key: "slabs_core",
      title: "Floor Slabs & Concrete Core",
      duration: "Weeks 17–26",
      rangeStart: 52,
      rangeEnd: 70,
      primarySystem: "Post-Tensioned Slabs & Core",
      crew: "86 Specialists",
      status: "Decking Floors",
      milestone: "Core topping & 6-level deck sign-off",
      summary:
        "Casting of the central elevator/shear core alongside 6 post-tensioned composite floor slabs rising level by level.",
      callouts: [
        "Central shear core leads vertical stability",
        "6 composite deck floor plates cured",
        "Integrated vertical MEP riser sleeves",
      ],
    },
    {
      step: 5,
      key: "facade",
      title: "Facade, Glazed Curtain Wall & Orange Fins",
      duration: "Weeks 27–36",
      rangeStart: 70,
      rangeEnd: 86,
      primarySystem: "Unitized Low-E Glazing",
      crew: "64 Specialists",
      status: "Enclosing Envelope",
      milestone: "Envelope airtightness & water test passed",
      summary:
        "Installation of insulated blue-tinted curtain wall glazing, aluminum mullions, and signature BuildCraft orange architectural shading fins.",
      callouts: [
        "Double-glazed thermal & acoustic panels",
        "Vertical orange aluminum sun-shading fins",
        "Envelope airtightness & water test passed",
      ],
    },
    {
      step: 6,
      key: "handover",
      title: "MEP, Roof Crown & Handover",
      duration: "Weeks 37–42",
      rangeStart: 86,
      rangeEnd: 100,
      primarySystem: "HVAC Crown & Demobilization",
      crew: "34 Specialists",
      status: "Handover Ready",
      milestone: "Commissioning & crane demobilization complete",
      summary:
        "Rooftop chiller skids, architectural parapet crown, plaza completion, final commissioning, and safe tower crane demobilization.",
      callouts: [
        "Rooftop chiller & VRF plant commissioned",
        "Tower crane safely dismantled",
        "100% safety & QA sign-off complete",
      ],
    },
  ],
};

export function getActivePhase(sequence: BuildSequence, progress: number) {
  const { phases } = sequence;
  for (let index = 0; index < phases.length; index += 1) {
    const phase = phases[index];
    if (
      progress >= phase.rangeStart &&
      progress <= phase.rangeEnd &&
      (index === phases.length - 1 || progress < phase.rangeEnd)
    ) {
      return { phase, index };
    }
  }
  return { phase: phases[phases.length - 1], index: phases.length - 1 };
}
