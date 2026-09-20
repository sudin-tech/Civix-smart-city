"""Category definitions and the dynamic citizen-report question sets.

The priority engine reads the *structured answers* captured by these questions
and applies deterministic, explainable weights (see services/priority.py).
Question weights are declarative here so the frontend form and the backend
priority engine always agree.
"""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Question:
    key: str
    label: str
    type: str  # select | radio | yes_no | text | number
    options: list[str] = field(default_factory=list)
    required: bool = False
    short: str = ""  # short label used in priority explanations
    puts: dict[str, int] = field(default_factory=dict)  # answer -> priority points

    def short_label(self) -> str:
        return self.short or self.label.rstrip("?").strip()


@dataclass(frozen=True)
class CategoryDef:
    code: str
    name: str
    short_name: str
    description: str
    environmental: bool
    questions: list[Question] = field(default_factory=list)
    default_subcategory: str = "General"


DURATION_OPTIONS = ["Less than a day", "1-3 days", "4-7 days", "More than 7 days"]
DURATION_POINTS = {"More than 7 days": 15}


def _yn(points: int) -> dict[str, int]:
    return {"Yes": points, "No": 0}


def question(
    key: str, label: str, qtype: str, options: list[str] | None = None, short: str = "",
    points: dict[str, int] | None = None, required: bool = False,
) -> Question:
    return Question(
        key=key, label=label, type=qtype,
        options=options or (["Yes", "No"] if qtype == "yes_no" else []),
        short=short, puts=points or {}, required=required,
    )


CATEGORIES: list[CategoryDef] = [
    CategoryDef(
        code="WASTE",
        name="Waste & Illegal Dumping",
        short_name="Waste",
        description="Illegal dumping, waste accumulation, overflowing collection points.",
        environmental=True,
        default_subcategory="Illegal dumping",
        questions=[
            question("waste_type", "What type of waste?", "select",
                     ["Household waste", "Construction debris", "Industrial waste", "E-waste",
                      "Organic waste", "Unknown / Other"], short="Waste type", required=True),
            question("size", "Approximate size?", "radio", ["Small", "Medium", "Large", "Very large"],
                     short="Waste size", points={"Large": 20, "Very large": 20, "Medium": 5}),
            question("blocking_road", "Is it blocking a road?", "yes_no", short="Blocking a road",
                     points=_yn(25)),
            question("blocking_sidewalk", "Is it blocking a sidewalk?", "yes_no",
                     short="Blocking a sidewalk", points=_yn(5)),
            question("blocking_drainage", "Is it blocking drainage?", "yes_no",
                     short="Blocking drainage", points=_yn(20)),
            question("near_school", "Is it near a school?", "yes_no", short="Near a school", points=_yn(20)),
            question("near_hospital", "Is it near a hospital?", "yes_no", short="Near a hospital",
                     points=_yn(20)),
            question("near_water", "Is it near a river / water source?", "yes_no",
                     short="Near river/water source", points=_yn(20)),
            question("duration", "How long has it been there?", "select", DURATION_OPTIONS,
                     short="Duration", points=DURATION_POINTS),
        ],
    ),
    CategoryDef(
        code="WATER_DRAINAGE",
        name="Water & Drainage",
        short_name="Water & Drainage",
        description="Blocked drainage, sewage leakage, water pollution and overflows.",
        environmental=True,
        default_subcategory="Drainage",
        questions=[
            question("issue_type", "Type of issue?", "select",
                     ["Blocked drainage", "Sewage leakage", "Water pollution",
                      "Contaminated-looking water", "Drainage overflow"], short="Issue type", required=True),
            question("drainage_blocked", "Is drainage blocked?", "yes_no", short="Drainage blocked",
                     points=_yn(20)),
            question("sewage_visible", "Is sewage visible?", "yes_no", short="Visible sewage",
                     points=_yn(25)),
            question("water_overflowing", "Is water overflowing?", "yes_no", short="Water overflowing",
                     points=_yn(20)),
            question("road_affected", "Is a road affected?", "yes_no", short="Road affected",
                     points=_yn(25)),
            question("water_body_affected", "Is a nearby water body affected?", "yes_no",
                     short="Water body affected", points=_yn(15)),
            question("duration", "How long has this been occurring?", "select", DURATION_OPTIONS,
                     short="Duration", points=DURATION_POINTS),
        ],
    ),
    CategoryDef(
        code="AIR_POLLUTION",
        name="Air Pollution",
        short_name="Air pollution",
        description="Open burning, smoke, strong odor and visible emissions.",
        environmental=True,
        default_subcategory="Open burning",
        questions=[
            question("pollution_type", "Type of pollution?", "select",
                     ["Open burning", "Smoke", "Strong odor", "Visible emissions", "Excessive dust"],
                     short="Pollution type", required=True),
            question("open_burning", "Is there open burning?", "yes_no", short="Open burning",
                     points=_yn(30)),
            question("smoke_visible", "Is smoke visible?", "yes_no", short="Visible smoke", points=_yn(10)),
            question("strong_odor", "Is there a strong odor?", "yes_no", short="Strong odor", points=_yn(5)),
            question("near_school_hospital", "Near a school or hospital?", "yes_no",
                     short="Near school/hospital", points=_yn(20)),
            question("ongoing", "Is the incident ongoing right now?", "yes_no", short="Ongoing incident",
                     points=_yn(20)),
        ],
    ),
    CategoryDef(
        code="GREEN_SPACE",
        name="Green Space & Nature",
        short_name="Green space",
        description="Damaged public trees, parks and natural areas.",
        environmental=True,
        default_subcategory="Park damage",
        questions=[
            question("damage_type", "Type of damage?", "select",
                     ["Tree damage", "Illegal dumping", "Park / playground damage",
                      "Environmental destruction"], short="Damage type", required=True),
            question("tree_damage", "Are trees damaged?", "yes_no", short="Tree damage", points=_yn(10)),
            question("illegal_dumping", "Is there illegal dumping?", "yes_no", short="Illegal dumping",
                     points=_yn(20)),
            question("park_damage", "Is public park or playground damage visible?", "yes_no",
                     short="Park damage", points=_yn(10)),
            question("sensitive_area", "Is the area environmentally sensitive?", "yes_no",
                     short="Sensitive area", points=_yn(15)),
            question("affected_area", "Approximate affected area?", "radio", ["Small", "Medium", "Large"],
                     short="Affected area", points={"Large": 15, "Medium": 5}),
        ],
    ),
    CategoryDef(
        code="ENVIRONMENTAL_HAZARD",
        name="Environmental / Public Hazard",
        short_name="Hazard",
        description="Dangerous waste, spills, biohazards and pollution incidents.",
        environmental=True,
        default_subcategory="Pollution incident",
        questions=[
            question("hazard_type", "Type of hazard?", "select",
                     ["Dangerous waste", "Chemical spill", "Pollution incident", "Biohazard",
                      "Environmental obstruction"], short="Hazard type", required=True),
            question("immediate_danger", "Is there immediate danger to people?", "yes_no",
                     short="Immediate danger", points=_yn(30)),
            question("public_access_affected", "Is public access affected?", "yes_no",
                     short="Public access affected", points=_yn(10)),
            question("nearby_sensitive", "Near a school, hospital or water source?", "yes_no",
                     short="Near sensitive location", points=_yn(20)),
            question("hazard_severity", "How severe does the hazard appear?", "radio",
                     ["Low", "Medium", "High"], short="Hazard severity",
                     points={"High": 10, "Medium": 5}),
        ],
    ),
    CategoryDef(
        code="ROAD_OBSTRUCTION",
        name="Road / Environmental Obstruction",
        short_name="Road obstruction",
        description="Road damage and environmental obstructions affecting movement.",
        environmental=False,
        default_subcategory="Obstruction",
        questions=[
            question("obstruction_type", "Type of obstruction?", "select",
                     ["Road damage", "Fallen tree / branch", "Blocked road",
                      "Environmental obstruction"], short="Obstruction type", required=True),
            question("blocks_road", "Does it block the road?", "yes_no", short="Blocking road",
                     points=_yn(25)),
            question("immediate_danger", "Is there immediate danger?", "yes_no", short="Immediate danger",
                     points=_yn(30)),
            question("duration", "How long has it been there?", "select", DURATION_OPTIONS,
                     short="Duration", points=DURATION_POINTS),
        ],
    ),
    CategoryDef(
        code="PUBLIC_INFRASTRUCTURE",
        name="Public Infrastructure",
        short_name="Infrastructure",
        description="Streetlights, water pipes and public furniture (extensibility).",
        environmental=False,
        default_subcategory="Other",
        questions=[
            question("infrastructure_type", "Type of infrastructure issue?", "select",
                     ["Streetlight", "Public water pipe damage", "Public bin damage",
                      "Broken public furniture", "Other"], short="Infrastructure type", required=True),
            question("safety_risk", "Does it create a safety risk?", "yes_no", short="Safety risk",
                     points=_yn(15)),
            question("duration", "How long has it been there?", "select", DURATION_OPTIONS,
                     short="Duration", points=DURATION_POINTS),
        ],
    ),
    CategoryDef(
        code="OTHER",
        name="Other Environmental Issue",
        short_name="Other",
        description="Any other environmental or civic problem.",
        environmental=False,
        default_subcategory="Other",
        questions=[
            question("describe_issue", "What kind of issue is it?", "text", short="Issue description"),
            question("immediate_danger", "Is there immediate danger?", "yes_no",
                     short="Immediate danger", points=_yn(30)),
            question("duration", "How long has it been there?", "select", DURATION_OPTIONS,
                     short="Duration", points=DURATION_POINTS),
        ],
    ),
]

CATEGORY_MAP: dict[str, CategoryDef] = {c.code: c for c in CATEGORIES}

PHOTO_EVIDENCE_POINTS = 5


def subcategory_from_answers(category_code: str, details: dict) -> str:
    """Derive a human subcategory from the first select answer (or default)."""
    cat = CATEGORY_MAP.get(category_code)
    if not cat or not cat.questions:
        return category_code.lower()
    first_select = next((q for q in cat.questions if q.type in ("select", "radio")), None)
    if first_select:
        answer = details.get(first_select.key)
        if isinstance(answer, str) and answer:
            return answer
    return cat.default_subcategory