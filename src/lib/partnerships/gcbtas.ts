// The 70:30 weighting and thresholds are provisional (pilot).

export type Criterion = {
  id: string; num: number; title: string; objective: string; explanation: string;
  indicators: string[]; evidence: string[]; checklist: string[]; scoring: string[];
  requirement: string; group?: string; draft?: boolean; missing?: boolean;
};

export const classificationStandards: Criterion[] = [
  {
    "id": "CS01",
    "num": 1,
    "title": "Presence of Community Ownership",
    "objective": "Verify that the community holds meaningful ownership and control of the CBT initiative, rather than only a nominal association.",
    "explanation": "Community ownership is assessed through legal or customary ownership, effective control, strategic influence, accountability and community rights over tourism decisions and assets. It is a foundational distinction between genuine CBT and externally controlled tourism.",
    "indicators": [
      "Legal/customary/traditional ownership",
      "Effective community control",
      "Strategic influence",
      "Rights over tourism assets",
      "Accountability to community."
    ],
    "evidence": [
      "Ownership records or agreements",
      "Governance documents",
      "Community interviews",
      "Local/traditional leadership, Decision records",
      "Asset/financial records."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective community ownership in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS02",
    "num": 2,
    "title": "Type of Ownership/Association",
    "objective": "Identify and document the legal and organizational form through which the CBT initiative operates.",
    "explanation": "GCBTAS recognizes diverse forms, including cooperatives, trusts, associations, companies, partnerships and hybrid arrangements. Legal form alone does not determine CBT status; control, participation, benefit distribution must be assessed.",
    "indicators": [
      "Legal/organizational form",
      "Ownership distribution",
      "Community control",
      "Participation",
      "Benefit distribution."
    ],
    "evidence": [
      "Registration documents",
      "Constitutions/trust deeds",
      "Share or membership records",
      "Governance arrangements",
      "Community evidence",
      "Who are the decision-makers",
      "Work collects income."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective type of ownership in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS03",
    "num": 3,
    "title": "Decision Making",
    "objective": "Assess whether the community holds effective authority over decisions affecting the CBT initiative.",
    "explanation": "Decision making is assessed through the ability of the community to initiate, deliberate, approve and revise decisions on tourism operations, priorities and use of resources. Consultation alone is insufficient where final authority rests outside the community.",
    "indicators": [
      "Decision-making authority",
      "Community deliberation",
      "Approval and veto rights",
      "Records of decisions taken",
      "Influence over strategic priorities."
    ],
    "evidence": [
      "Meeting minutes",
      "Governance rules",
      "Decision records",
      "Community interviews",
      "Records of contested decisions."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall meet the GCBTAS requirement for Decision Making, demonstrated in practice and supported by verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS04",
    "num": 4,
    "title": "Transparency",
    "objective": "Assess whether the initiative openly shares information on finances, decisions, benefits and operations with the community.",
    "explanation": "Transparency is assessed through the availability, accuracy, timeliness and accessibility of information on income, expenditure, benefit distribution, decisions and agreements. Information should be provided in forms and languages that community members can understand, and members should be able to request and receive it without obstruction.",
    "indicators": [
      "Disclosure of financial information",
      "Accessible reporting to the community",
      "Communication of decisions and agreements",
      "Clarity of benefit distribution",
      "Ability of members to request information",
      "Access to income and expenditure records, salaries and wages records."
    ],
    "evidence": [
      "Financial statements or income and expenditure records",
      "Reports or minutes shared with the community",
      "Notices, meeting records or public displays",
      "Benefit distribution records",
      "Community interviews."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall meet the GCBTAS requirement for Transparency, demonstrated in practice and supported by verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS05",
    "num": 5,
    "title": "Legal Structure",
    "objective": "Assess whether the initiative has an identifiable, lawful and appropriate organizational structure and complies with applicable requirements.",
    "explanation": "GCBTAS does not impose one universal legal form. Legal compliance establishes the baseline, while the assessment considers whether the structure supports community accountability and CBT principles.",
    "indicators": [
      "Identifiable structure",
      "Legal compliance",
      "Defined roles",
      "Appropriate organizational arrangements",
      "Community accountability."
    ],
    "evidence": [
      "Registration/licenses",
      "Constitutions/contracts",
      "Permits",
      "Organizational records",
      "Compliance evidence",
      "Testimonies from community members."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective legal structure in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS06",
    "num": 6,
    "title": "Leadership",
    "objective": "Assess whether leaders can manage the initiative effectively while remaining accountable to the community.",
    "explanation": "Leadership should facilitate participation, transparency, empowerment, conflict management and long-term community objectives rather than concentrate power externally.",
    "indicators": [
      "Leadership roles",
      "Community accountability",
      "Participation/empowerment",
      "Conflict management",
      "Leadership capacity."
    ],
    "evidence": [
      "Governance documents",
      "Leader/community interviews",
      "Meeting records",
      "Training records",
      "Leadership procedures",
      "Community members' testimonies."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective leadership in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS07",
    "num": 7,
    "title": "Participation",
    "objective": "Assess the depth and influence of community participation across the CBT initiative.",
    "explanation": "Participation should extend beyond attendance to meaningful involvement in planning, implementation, management, monitoring and decision making, including meaningful access for under-represented groups.",
    "indicators": [
      "Planning participation",
      "Implementation/management",
      "Monitoring",
      "Decision making",
      "Inclusion."
    ],
    "evidence": [
      "Meeting records",
      "Participation plans",
      "Community interviews",
      "Decision records",
      "Observation."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective participation in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS08",
    "num": 8,
    "title": "Economic Distribution",
    "objective": "Assess how tourism-generated benefits are distributed and how much value remains within the community.",
    "explanation": "The assessment considers income, employment, local procurement, enterprise opportunities, ownership returns and leakage. The focus is on how tourism value is retained and distributed, not simply whether revenue is generated.",
    "indicators": [
      "Benefit distribution",
      "Local employment",
      "Local procurement",
      "Enterprise opportunities",
      "Retention/leakage",
      "Training opportunities."
    ],
    "evidence": [
      "Financial records",
      "Employment records",
      "Procurement records",
      "Ownership/dividend records",
      "Community benefit records."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective economic distribution in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS09",
    "num": 9,
    "title": "Cultural Preservation",
    "objective": "Assess whether tourism supports protection, continuity and community control of tangible and intangible culture.",
    "explanation": "Tourism should support dignity, local authority and intergenerational transmission while avoiding harmful commodification, stereotyping and external appropriation.",
    "indicators": [
      "Cultural authority",
      "Tangible/intangible protection",
      "Intergenerational transmission",
      "Cultural-use protocols",
      "Commodification risks."
    ],
    "evidence": [
      "Cultural protocols",
      "Community interviews",
      "Activity observation",
      "Heritage records",
      "Community approval evidence."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective cultural preservation in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS10",
    "num": 10,
    "title": "Local Employment",
    "objective": "Assess whether the CBT initiative provides meaningful employment opportunities for host-community residents.",
    "explanation": "Employment should be considered in terms of access, fair conditions, skills development and advancement, as well as local retention of employment value.",
    "indicators": [
      "Local employment",
      "Fair conditions",
      "Training",
      "Advancement",
      "Local value retention."
    ],
    "evidence": [
      "Employment records",
      "Contracts",
      "Training records",
      "Staff interviews",
      "Payroll records."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective local employment in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS11",
    "num": 11,
    "title": "Gender Inclusion",
    "objective": "Assess equitable access for women to ownership, employment, leadership, decision making, training and tourism benefits.",
    "explanation": "The assessment distinguishes formal inclusion from substantive participation and identifies barriers to equitable access in the local context.",
    "indicators": [
      "Ownership/benefit access",
      "Employment/training",
      "Leadership",
      "Decision making",
      "Barriers addressed."
    ],
    "evidence": [
      "Ownership/membership records",
      "Employment/training records",
      "Governance records",
      "Interviews",
      "Equality measures."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective gender inclusion in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS12",
    "num": 12,
    "title": "Community Wellbeing",
    "objective": "Assess the social, economic, cultural and quality-of-life effects of tourism on the host community.",
    "explanation": "Tourism should contribute to community priorities while avoiding significant social costs, displacement, inequality or deterioration in wellbeing.",
    "indicators": [
      "Community priorities",
      "Social/economic benefits",
      "Quality-of-life effects",
      "Negative impacts",
      "Community perceptions."
    ],
    "evidence": [
      "Community plans",
      "Consultations/interviews",
      "Impact records",
      "Monitoring records",
      "Mitigation actions."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective community wellbeing in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS13",
    "num": 13,
    "title": "Visitor Education",
    "objective": "Assess whether visitors receive meaningful information that supports respectful and informed engagement.",
    "explanation": "Visitor education should address local culture, community values, environmental responsibilities and appropriate behaviour, using accurate and locally grounded information.",
    "indicators": [
      "Culture/values information",
      "Environmental guidance",
      "Behaviour guidance",
      "Accuracy/local grounding",
      "Appropriateness."
    ],
    "evidence": [
      "Visitor materials",
      "Interpretation/briefings",
      "Website/booking information",
      "Observation",
      "Community input."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective visitor education in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS14",
    "num": 14,
    "title": "Heritage Protection",
    "objective": "Assess whether tourism contributes to safeguarding tangible and intangible heritage and respects community authority.",
    "explanation": "Heritage use and interpretation should protect cultural integrity and remain subject to meaningful community influence.",
    "indicators": [
      "Tangible heritage",
      "Intangible heritage",
      "Interpretation",
      "Community authority",
      "Risk management."
    ],
    "evidence": [
      "Heritage records",
      "Protocols",
      "Interpretive materials",
      "Interviews",
      "Observation."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective heritage protection in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS15",
    "num": 15,
    "title": "Resource Management",
    "objective": "Assess responsible use of natural, cultural and material resources associated with tourism operations.",
    "explanation": "Assessment should consider significant resource pressures, monitoring, reduction measures and community involvement, with requirements proportionate to context.",
    "indicators": [
      "Resource uses",
      "Monitoring",
      "Reduction measures",
      "Community involvement",
      "Context-appropriate practices."
    ],
    "evidence": [
      "Resource records",
      "Management procedures",
      "Observation",
      "Interviews",
      "Permits/reports."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective resource management in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS16",
    "num": 16,
    "title": "Waste Management",
    "objective": "Assess whether tourism waste is prevented, reduced, separated, recovered and appropriately disposed of.",
    "explanation": "Applicable law establishes the baseline. GCBTAS encourages stronger waste reduction and recovery practices while recognizing infrastructure differences.",
    "indicators": [
      "Prevention/reduction",
      "Separation",
      "Reuse/recovery",
      "Treatment/disposal",
      "Legal compliance."
    ],
    "evidence": [
      "Waste procedures",
      "Service records",
      "Observation",
      "Disposal records",
      "Compliance evidence."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective waste management in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS17",
    "num": 17,
    "title": "Biodiversity",
    "objective": "Assess tourism impacts on relevant species, habitats and ecosystems.",
    "explanation": "Assessment should consider conservation practices, visitor impacts, resource use and community stewardship, with ecological requirements adapted to local risks.",
    "indicators": [
      "Biodiversity risks",
      "Conservation practices",
      "Visitor impacts",
      "Resource controls",
      "Community stewardship."
    ],
    "evidence": [
      "Conservation plans",
      "Observation",
      "Monitoring",
      "Community/expert interviews",
      "Permits/records."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective biodiversity in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS18",
    "num": 18,
    "title": "Sustainable Construction",
    "objective": "Assess whether tourism infrastructure is designed, built and maintained with appropriate environmental, cultural and community considerations.",
    "explanation": "Applicable building requirements establish the baseline; sustainability expectations should reflect local physical, cultural and environmental context.",
    "indicators": [
      "Building compliance",
      "Resource/environmental considerations",
      "Cultural fit",
      "Maintenance",
      "Community impacts."
    ],
    "evidence": [
      "Approvals/permits",
      "Design/construction records",
      "Maintenance records",
      "Observation",
      "Assessments."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective sustainable construction in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS19",
    "num": 19,
    "title": "Climate Responsibility",
    "objective": "Assess the initiative's material climate impacts and vulnerability to climate-related risks.",
    "explanation": "Depending on scale and context, assessment may include energy, emissions, transport, adaptation, resilience and preparedness.",
    "indicators": [
      "Climate risks/impacts",
      "Energy/emissions",
      "Adaptation",
      "Resilience",
      "Improvement."
    ],
    "evidence": [
      "Energy/emissions records",
      "Risk assessments",
      "Adaptation plans",
      "Operational records",
      "Improvement evidence."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective climate responsibility in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS20",
    "num": 20,
    "title": "Governance Systems",
    "objective": "Assess whether clear, transparent and accountable structures manage the CBT initiative and its relationship with the community.",
    "explanation": "Good governance makes ownership and participation operational through defined roles, oversight, participation and mechanisms for resolving disputes.",
    "indicators": [
      "Roles/responsibilities",
      "Community accountability",
      "Governance participation",
      "Financial oversight",
      "Conflict resolution."
    ],
    "evidence": [
      "Governance documents",
      "Meeting records",
      "Oversight records",
      "Interviews",
      "Resolution procedures."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective governance systems in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  },
  {
    "id": "CS21",
    "num": 21,
    "title": "Monitoring Systems",
    "objective": "Assess whether performance is systematically monitored and used to support decisions and improvement.",
    "explanation": "Monitoring should serve community decision making and continuous improvement rather than only external reporting and should be proportionate to scale and risk.",
    "indicators": [
      "Monitoring areas",
      "Regular collection",
      "Community use",
      "Corrective action",
      "Proportionality."
    ],
    "evidence": [
      "Monitoring reports",
      "Performance data",
      "Decision records",
      "Improvement records",
      "Community feedback."
    ],
    "checklist": [
      "Requirement addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate effective monitoring systems in accordance with the applicable GCBTAS requirement and verified evidence.",
    "missing": false,
    "draft": false
  }
];

export const ratingDimensions: Criterion[] = [
  {
    "id": "RD01",
    "num": 1,
    "title": "Cleanliness (rooms, facilities)",
    "objective": "Assess cleanliness of guest rooms and visitor facilities.",
    "explanation": "Facilities should be clean, hygienic and maintained to a level appropriate to the type of CBT operation.",
    "indicators": [
      "Guest rooms/facilities",
      "Cleaning routines",
      "Hygiene outcomes",
      "Guest feedback."
    ],
    "evidence": [
      "Observation",
      "Cleaning records",
      "Staff interviews",
      "Guest feedback."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD02",
    "num": 2,
    "title": "Maintenance Standards",
    "objective": "Assess the condition and upkeep of facilities and equipment.",
    "explanation": "Maintenance should be timely, functional and appropriate to visitor safety and service expectations.",
    "indicators": [
      "Condition",
      "Preventive maintenance",
      "Repairs",
      "Safety implications."
    ],
    "evidence": [
      "Maintenance records",
      "Observation",
      "Repair logs",
      "Staff interviews."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD03",
    "num": 3,
    "title": "Staff Professionalism",
    "objective": "Assess staff professionalism and service conduct.",
    "explanation": "Staff should demonstrate appropriate knowledge, communication, courtesy and conduct for the service context.",
    "indicators": [
      "Knowledge",
      "Courtesy",
      "Communication",
      "Conduct."
    ],
    "evidence": [
      "Observation",
      "Training records",
      "Guest feedback",
      "Staff interviews",
      "Peer reviews."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD04",
    "num": 4,
    "title": "Responsiveness",
    "objective": "Assess how effectively staff respond to visitor needs and requests.",
    "explanation": "Responses should be timely, respectful and appropriate while remaining consistent with community values.",
    "indicators": [
      "Response time",
      "Problem solving",
      "Communication",
      "Consistency."
    ],
    "evidence": [
      "Observation",
      "Guest feedback",
      "Complaint records",
      "Interviews."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD05",
    "num": 5,
    "title": "Safety and Security",
    "objective": "Assess visitor safety and security practices.",
    "explanation": "The initiative should identify relevant risks and maintain appropriate safety procedures, information and emergency arrangements.",
    "indicators": [
      "Risk identification",
      "Safety procedures",
      "Visitor information",
      "Emergency readiness."
    ],
    "evidence": [
      "Risk records",
      "Procedures",
      "Observation",
      "Incident records."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD06",
    "num": 6,
    "title": "Comfort Level",
    "objective": "Assess visitor comfort in facilities and services.",
    "explanation": "Comfort should be appropriate to the type, setting and expectations of the CBT experience without undermining local character.",
    "indicators": [
      "Facilities",
      "Sleeping/rest areas",
      "Climate conditions",
      "Visitor feedback."
    ],
    "evidence": [
      "Observation",
      "Guest feedback",
      "Maintenance records",
      "Service information."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD07",
    "num": 7,
    "title": "Accessibility (physical)",
    "objective": "Assess physical accessibility of relevant visitor facilities and services.",
    "explanation": "The initiative should identify feasible accessibility improvements and communicate limitations accurately.",
    "indicators": [
      "Access routes",
      "Facilities",
      "Information",
      "Reasonable improvements."
    ],
    "evidence": [
      "Observation",
      "Accessibility information",
      "Improvement records",
      "Guest feedback."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD08",
    "num": 8,
    "title": "Booking Efficiency",
    "objective": "Assess the efficiency and clarity of booking arrangements.",
    "explanation": "Booking processes should be accessible, accurate and transparent about services, conditions and community-based characteristics.",
    "indicators": [
      "Availability information",
      "Response time",
      "Accuracy",
      "Booking terms."
    ],
    "evidence": [
      "Booking records",
      "Website/materials",
      "Visitor feedback",
      "Staff interviews."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD09",
    "num": 9,
    "title": "Complaint Handling",
    "objective": "Assess the handling of visitor complaints and feedback.",
    "explanation": "Complaints should be acknowledged, addressed fairly and used where appropriate to improve service.",
    "indicators": [
      "Complaint channels",
      "Response",
      "Resolution",
      "Learning."
    ],
    "evidence": [
      "Complaint records",
      "Feedback systems",
      "Interviews",
      "Improvement records."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD10",
    "num": 10,
    "title": "Consistency of Service",
    "objective": "Assess consistency of service delivery.",
    "explanation": "Service should meet the initiative's stated expectations while allowing appropriate contextual and community-based variation.",
    "indicators": [
      "Service standards",
      "Consistency",
      "Staff understanding",
      "Corrective action."
    ],
    "evidence": [
      "Procedures",
      "Observation",
      "Guest feedback",
      "Training records."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD11",
    "num": 11,
    "title": "Food Quality",
    "objective": "Assess the quality, freshness and presentation of food offered to visitors.",
    "explanation": "Food quality should be appropriate to the operation and delivered consistently with applicable safety requirements.",
    "indicators": [
      "Freshness",
      "Preparation",
      "Presentation",
      "Consistency."
    ],
    "evidence": [
      "Menus",
      "Observation",
      "Guest feedback",
      "Food records."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD12",
    "num": 12,
    "title": "Hygiene Standards",
    "objective": "Assess food hygiene and safe handling practices.",
    "explanation": "Food handling should comply with applicable law and appropriate hygiene practices throughout preparation, storage and service.",
    "indicators": [
      "Handling",
      "Storage",
      "Cleanliness",
      "Compliance."
    ],
    "evidence": [
      "Observation",
      "Hygiene records",
      "Training",
      "Inspection records."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD13",
    "num": 13,
    "title": "Use of Local Ingredients",
    "objective": "Assess the use and visibility of locally sourced ingredients where feasible.",
    "explanation": "Local sourcing should strengthen community value retention without compromising safety, quality or affordability.",
    "indicators": [
      "Local sourcing",
      "Supplier relationships",
      "Seasonality",
      "Visitor information."
    ],
    "evidence": [
      "Procurement records",
      "Menus",
      "Supplier records",
      "Interviews."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD14",
    "num": 14,
    "title": "Traditional Cuisine Representation",
    "objective": "Assess representation of relevant local or traditional cuisine.",
    "explanation": "Traditional foods should be represented accurately and respectfully, with community knowledge informing interpretation where appropriate.",
    "indicators": [
      "Local dishes",
      "Accuracy",
      "Community input",
      "Context."
    ],
    "evidence": [
      "Menus",
      "Community interviews",
      "Observation",
      "Interpretive materials."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD15",
    "num": 15,
    "title": "Dietary Inclusivity",
    "objective": "Assess whether reasonable dietary needs can be accommodated.",
    "explanation": "The initiative should communicate available options and limitations clearly and provide feasible inclusive choices.",
    "indicators": [
      "Dietary information",
      "Options",
      "Communication",
      "Food safety."
    ],
    "evidence": [
      "Menus",
      "Booking information",
      "Observation",
      "Guest feedback."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD16",
    "num": 16,
    "title": "Sustainability of Sourcing",
    "objective": "Assess the environmental and social responsibility of sourcing practices.",
    "explanation": "Sourcing should consider local value retention, environmental impacts, ethical practices and traceability where relevant.",
    "indicators": [
      "Supplier practices",
      "Local sourcing",
      "Environmental impacts",
      "Traceability."
    ],
    "evidence": [
      "Procurement records",
      "Supplier information",
      "Policies",
      "Invoices."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD17",
    "num": 17,
    "title": "Fair Pricing",
    "objective": "Assess fairness and transparency of pricing.",
    "explanation": "Prices should be clearly communicated and reasonably related to the service offered, with community value considered.",
    "indicators": [
      "Price transparency",
      "Consistency",
      "Value",
      "Additional charges."
    ],
    "evidence": [
      "Price lists",
      "Booking terms",
      "Guest feedback",
      "Financial records."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD18",
    "num": 18,
    "title": "Cultural Authenticity of Food",
    "objective": "Assess the cultural authenticity and respectful presentation of food experiences.",
    "explanation": "Food experiences should represent local culinary practices without misleading claims or inappropriate appropriation.",
    "indicators": [
      "Authenticity",
      "Representation",
      "Community input",
      "Interpretation."
    ],
    "evidence": [
      "Menus",
      "Community interviews",
      "Observation",
      "Visitor materials."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD19",
    "num": 19,
    "title": "Waste Reduction Practices",
    "objective": "Assess waste reduction in food and beverage operations.",
    "explanation": "The initiative should reduce avoidable food and packaging waste and use appropriate recovery and disposal practices.",
    "indicators": [
      "Food waste",
      "Packaging",
      "Separation",
      "Recovery",
      "Reduce, Re-use, Re-cycle."
    ],
    "evidence": [
      "Waste records",
      "Observation",
      "Procurement records",
      "Procedures."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD20",
    "num": 20,
    "title": "Visitor Engagement in Food Experiences",
    "objective": "Assess the quality and appropriateness of visitor engagement in food experiences.",
    "explanation": "Participation should be meaningful, safe and respectful of local knowledge, practices and community boundaries.",
    "indicators": [
      "Participation",
      "Safety",
      "Interpretation",
      "Community control."
    ],
    "evidence": [
      "Experience design",
      "Observation",
      "Visitor feedback",
      "Community input."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD21",
    "num": 21,
    "title": "Authentic Cultural Experiences",
    "objective": "Assess authenticity and integrity of cultural experiences offered to visitors.",
    "explanation": "Experiences should reflect community-defined culture and avoid misleading or unnecessarily staged representations.",
    "indicators": [
      "Authenticity",
      "Community authority",
      "Accuracy",
      "Visitor understanding."
    ],
    "evidence": [
      "Experience materials",
      "Community interviews",
      "Observation",
      "Visitor feedback."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD22",
    "num": 22,
    "title": "Interaction with Community",
    "objective": "Assess the quality and appropriateness of visitor interaction with community members.",
    "explanation": "Interaction should be voluntary, respectful and consistent with community preferences and boundaries.",
    "indicators": [
      "Consent",
      "Respect",
      "Interaction quality",
      "Boundaries."
    ],
    "evidence": [
      "Protocols",
      "Observation",
      "Community interviews",
      "Visitor feedback."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD23",
    "num": 23,
    "title": "Educational Value",
    "objective": "Assess the educational value of the visitor experience.",
    "explanation": "Experiences should help visitors understand relevant cultural, social or environmental context without misrepresentation.",
    "indicators": [
      "Learning content",
      "Accuracy",
      "Engagement",
      "Context."
    ],
    "evidence": [
      "Interpretive materials",
      "Visitor feedback",
      "Observation",
      "Community review."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD24",
    "num": 24,
    "title": "Guided Activities",
    "objective": "Assess the quality and appropriateness of guided activities.",
    "explanation": "Guides should provide accurate information, manage risks and facilitate respectful visitor engagement.",
    "indicators": [
      "Guide competence",
      "Accuracy",
      "Safety",
      "Engagement."
    ],
    "evidence": [
      "Guide training",
      "Observation",
      "Visitor feedback",
      "Procedures."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD25",
    "num": 25,
    "title": "Interpretation Quality",
    "objective": "Assess the clarity, accuracy and quality of interpretation.",
    "explanation": "Interpretation should be locally grounded, understandable and consistent with community authority over representation.",
    "indicators": [
      "Accuracy",
      "Clarity",
      "Local grounding",
      "Community control."
    ],
    "evidence": [
      "Interpretive materials",
      "Community review",
      "Observation",
      "Visitor feedback."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD26",
    "num": 26,
    "title": "Storytelling",
    "objective": "Assess the quality and integrity of storytelling used in the visitor experience.",
    "explanation": "Stories should be authentic, respectful and presented with appropriate community authority and context.",
    "indicators": [
      "Accuracy",
      "Voice/authority",
      "Context",
      "Respect."
    ],
    "evidence": [
      "Story materials",
      "Community interviews",
      "Observation",
      "Visitor feedback."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD27",
    "num": 27,
    "title": "Visitor Immersion",
    "objective": "Assess the extent to which visitors can engage meaningfully with the experience.",
    "explanation": "Immersion should deepen understanding without compromising community boundaries or authenticity.",
    "indicators": [
      "Engagement",
      "Meaningfulness",
      "Boundaries",
      "Experience design."
    ],
    "evidence": [
      "Observation",
      "Visitor feedback",
      "Experience materials",
      "Community input."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD28",
    "num": 28,
    "title": "Respectful Engagement",
    "objective": "Assess whether visitor engagement respects community values, culture and environmental responsibilities.",
    "explanation": "The initiative should communicate expectations and manage interactions in ways that protect dignity and local authority.",
    "indicators": [
      "Visitor guidance",
      "Respect",
      "Community boundaries",
      "Behaviour management."
    ],
    "evidence": [
      "Guidance materials",
      "Observation",
      "Community feedback",
      "Incident records."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD29",
    "num": 29,
    "title": "Avoidance of Staged/Artificial Experiences",
    "objective": "Assess whether experiences avoid misleadingly staged or artificial representations of community life.",
    "explanation": "Some presentation is legitimate in tourism; the concern is whether visitors are misled about authenticity or community-defined cultural practice.",
    "indicators": [
      "Authenticity claims",
      "Representation",
      "Community control",
      "Disclosure."
    ],
    "evidence": [
      "Experience design",
      "Community interviews",
      "Visitor materials",
      "Observation."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD30",
    "num": 30,
    "title": "Uniqueness",
    "objective": "Assess the distinctiveness and locally grounded character of the visitor experience.",
    "explanation": "Distinctiveness should arise from genuine community, cultural, environmental or place-based characteristics rather than manufactured claims.",
    "indicators": [
      "Distinctive features",
      "Local grounding",
      "Authenticity",
      "Visitor understanding."
    ],
    "evidence": [
      "Experience descriptions",
      "Visitor feedback",
      "Community interviews",
      "Observation."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD31",
    "num": 31,
    "title": "Visibility of Community Ownership",
    "objective": "Assess whether the community-based ownership of the initiative is accurately communicated to visitors.",
    "explanation": "Communication should make ownership understandable without overstating or misrepresenting the nature of community control.",
    "indicators": [
      "Ownership information",
      "Accuracy",
      "Visitor understanding",
      "Disclosure."
    ],
    "evidence": [
      "Visitor materials",
      "Website/booking information",
      "Interviews",
      "Observation."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD32",
    "num": 32,
    "title": "Transparency to Guests",
    "objective": "Assess transparency of information provided to visitors about the initiative and its services.",
    "explanation": "Guests should receive clear, accurate information about what is offered, conditions, pricing and relevant CBT characteristics.",
    "indicators": [
      "Accuracy",
      "Pricing",
      "Service information",
      "CBT information."
    ],
    "evidence": [
      "Booking materials",
      "Website",
      "Visitor information",
      "Guest feedback."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD33",
    "num": 33,
    "title": "Community Presence in Operations",
    "objective": "Assess meaningful community presence in tourism service delivery.",
    "explanation": "Community members should have appropriate roles and visibility in operations without requiring performative participation.",
    "indicators": [
      "Community roles",
      "Operational involvement",
      "Visibility",
      "Authenticity."
    ],
    "evidence": [
      "Staff records",
      "Observation",
      "Community interviews",
      "Schedules."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD34",
    "num": 34,
    "title": "Ethical Communication",
    "objective": "Assess whether marketing and visitor communication represent the community accurately and ethically.",
    "explanation": "Communication should avoid stereotypes, misleading claims, cultural appropriation and unsupported sustainability claims.",
    "indicators": [
      "Accuracy",
      "Consent/control",
      "Representation",
      "Claims."
    ],
    "evidence": [
      "Marketing materials",
      "Community review",
      "Digital channels",
      "Interviews."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD35",
    "num": 35,
    "title": "Fair Trade Practices",
    "objective": "Assess fairness in commercial relationships and value distribution.",
    "explanation": "Trading arrangements should be transparent and should avoid unfair extraction of value from community producers and partners.",
    "indicators": [
      "Terms",
      "Prices",
      "Supplier relationships",
      "Value distribution."
    ],
    "evidence": [
      "Contracts",
      "Invoices",
      "Procurement records",
      "Partner interviews."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD36",
    "num": 36,
    "title": "Inclusivity in Services",
    "objective": "Assess inclusivity of visitor services.",
    "explanation": "Services should be delivered fairly and without unjustified exclusion, with reasonable attention to accessibility and diverse visitor needs.",
    "indicators": [
      "Access",
      "Non-discrimination",
      "Service adaptation",
      "Information."
    ],
    "evidence": [
      "Policies",
      "Observation",
      "Visitor feedback",
      "Staff interviews."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD37",
    "num": 37,
    "title": "Local Employment Visibility",
    "objective": "Assess whether local employment is meaningfully reflected in service delivery and communicated accurately where relevant.",
    "explanation": "Local employment should contribute to community value without turning employees into marketing devices.",
    "indicators": [
      "Local staffing",
      "Roles",
      "Skills",
      "Appropriate communication."
    ],
    "evidence": [
      "Employment records",
      "Staff interviews",
      "Observation",
      "Visitor materials."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD38",
    "num": 38,
    "title": "Cultural Sensitivity in Service",
    "objective": "Assess culturally respectful service delivery.",
    "explanation": "Staff and visitor interactions should recognize local cultural norms, boundaries and community authority.",
    "indicators": [
      "Cultural awareness",
      "Staff conduct",
      "Visitor guidance",
      "Respect of private spaces."
    ],
    "evidence": [
      "Training records",
      "Observation",
      "Community feedback",
      "Visitor materials."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD39",
    "num": 39,
    "title": "Visitor Awareness of CBT Values",
    "objective": "Assess whether visitors are made aware of the community-based tourism values underpinning the initiative.",
    "explanation": "Visitors should receive clear and accurate information on community ownership, community benefit, respectful conduct and the purpose of the initiative, communicated in an accessible and non-promotional manner during the visitor experience.",
    "indicators": [
      "Communication of CBT values",
      "Accuracy of information given to visitors",
      "Accessibility of the information provided",
      "Integration of values into the visitor experience",
      "Visitor understanding."
    ],
    "evidence": [
      "Visitor information materials",
      "Briefing or interpretation notes",
      "Visitor feedback",
      "Observation of the visitor experience",
      "Staff or guide interviews."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD40",
    "num": 40,
    "title": "Reinforcement of Community Benefits",
    "objective": "Assess whether service delivery reinforces rather than undermines community benefits.",
    "explanation": "Operational and visitor practices should support local employment, procurement, entrepreneurship and equitable value retention where applicable.",
    "indicators": [
      "Local value",
      "Procurement",
      "Employment",
      "Entrepreneurship."
    ],
    "evidence": [
      "Financial/procurement records",
      "Employment records",
      "Observation",
      "Community interviews."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD41",
    "num": 41,
    "title": "Environmental Practices (visible to guests)",
    "objective": "Assess environmental practices visible and relevant to visitor-facing operations.",
    "explanation": "Visitors should encounter practices that reduce avoidable environmental impacts and reflect the initiative's sustainability commitments.",
    "indicators": [
      "Waste",
      "Energy",
      "Water",
      "Visitor practices."
    ],
    "evidence": [
      "Observation",
      "Operational records",
      "Visitor information",
      "Monitoring."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD42",
    "num": 42,
    "title": "Waste Reduction",
    "objective": "Assess overall waste reduction in tourism operations.",
    "explanation": "Waste should be prevented, reduced, separated and appropriately managed, with improvement pursued where feasible.",
    "indicators": [
      "Prevention",
      "Reduction",
      "Separation",
      "Recovery/disposal."
    ],
    "evidence": [
      "Waste records",
      "Observation",
      "Procedures",
      "Service records."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD43",
    "num": 43,
    "title": "Energy Efficiency",
    "objective": "Assess efficient and responsible use of energy.",
    "explanation": "The initiative should identify practical opportunities to reduce unnecessary energy use and improve efficiency.",
    "indicators": [
      "Energy use",
      "Efficient equipment",
      "Behaviour",
      "Improvement."
    ],
    "evidence": [
      "Energy records",
      "Observation",
      "Maintenance records",
      "Improvement plans."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD44",
    "num": 44,
    "title": "Water Conservation",
    "objective": "Assess responsible and efficient use of water.",
    "explanation": "Water use should be monitored where feasible and unnecessary consumption reduced in line with local conditions and requirements.",
    "indicators": [
      "Water use",
      "Efficiency",
      "Leak management",
      "Visitor/staff practices."
    ],
    "evidence": [
      "Water records",
      "Observation",
      "Maintenance",
      "Procedures."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD45",
    "num": 45,
    "title": "Responsible Tourism Messaging",
    "objective": "Assess whether visitor messaging promotes responsible tourism behaviour.",
    "explanation": "Messages should be accurate, practical and relevant to local cultural and environmental conditions.",
    "indicators": [
      "Behaviour guidance",
      "Cultural respect",
      "Environmental guidance",
      "Accuracy."
    ],
    "evidence": [
      "Signage",
      "Briefings",
      "Digital materials",
      "Observation."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD46",
    "num": 46,
    "title": "Contribution to Conservation",
    "objective": "Assess the initiative's contribution to relevant conservation efforts.",
    "explanation": "Conservation contributions should be meaningful, appropriate to context and transparent about their purpose.",
    "indicators": [
      "Conservation action",
      "Resource contribution",
      "Partnerships",
      "Transparency."
    ],
    "evidence": [
      "Project records",
      "Financial records",
      "Partner evidence",
      "Observation."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD47",
    "num": 47,
    "title": "Social Responsibility Programs",
    "objective": "Assess social responsibility practices relevant to the CBT initiative and community.",
    "explanation": "Initiatives should identify meaningful social priorities and avoid using community programmes solely as promotional devices.",
    "indicators": [
      "Community priorities",
      "Programmes",
      "Outcomes",
      "Accountability."
    ],
    "evidence": [
      "Programme records",
      "Community feedback",
      "Reports",
      "Observation."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD48",
    "num": 48,
    "title": "Ethical Sourcing",
    "objective": "Assess ethical and responsible sourcing of goods and services.",
    "explanation": "Procurement should consider fair treatment, local value retention, environmental impacts and relevant supplier risks.",
    "indicators": [
      "Supplier practices",
      "Fair terms",
      "Local sourcing",
      "Environmental/social risks."
    ],
    "evidence": [
      "Procurement records",
      "Supplier information",
      "Contracts",
      "Invoices."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD49",
    "num": 49,
    "title": "Monitoring Impacts",
    "objective": "Assess whether relevant tourism impacts are monitored and acted upon.",
    "explanation": "Monitoring should generate useful information for decisions and corrective action, proportionate to the initiative's scale and risks.",
    "indicators": [
      "Impact areas",
      "Data collection",
      "Review",
      "Corrective action."
    ],
    "evidence": [
      "Monitoring reports",
      "Data",
      "Meeting records",
      "Improvement actions."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  },
  {
    "id": "RD50",
    "num": 50,
    "title": "Continuous Improvement",
    "objective": "Assess whether the initiative uses assessment, feedback and evidence to improve performance over time.",
    "explanation": "Improvement should be documented, prioritized and linked to identified gaps, risks or community and visitor feedback.",
    "indicators": [
      "Improvement priorities",
      "Actions",
      "Review",
      "Learning."
    ],
    "evidence": [
      "Improvement plans",
      "Feedback records",
      "Follow-up assessments",
      "Meeting records."
    ],
    "checklist": [
      "Dimension addressed",
      "Implemented in practice",
      "Evidence verified",
      "Contextual judgement documented."
    ],
    "scoring": [
      "1 = Not present",
      "2 = Weak",
      "3 = Moderate",
      "4 = Strong",
      "5 = Excellent"
    ],
    "requirement": "The CBT entity shall demonstrate performance appropriate to this rating dimension, supported by verified evidence and consistent with applicable GCBTAS requirements.",
    "missing": false,
    "draft": false
  }
];

export const ratingGroups = [
  { n: 1, name: "Service Quality", from: 1, to: 10 },
  { n: 2, name: "Food & Beverage", from: 11, to: 20 },
  { n: 3, name: "Experience & Authenticity", from: 21, to: 30 },
  { n: 4, name: "CBT Integration in Service Delivery", from: 31, to: 40 },
  { n: 5, name: "Sustainability & Responsibility", from: 41, to: 50 },
];

export const scoringLevels = [
  { score: 1, label: "Not present", mark: "\u2717" },
  { score: 2, label: "Weak", mark: "\u25CB" },
  { score: 3, label: "Moderate", mark: "\u25D0" },
  { score: 4, label: "Strong", mark: "\u2713" },
  { score: 5, label: "Excellent", mark: "\u2605" },
];

export const corePrinciples = [
  {
    "code": "P1",
    "title": "Verified Community Ownership",
    "desc": "Formal, legal or customary ownership by the community (ownership documents must be present).",
    "priority": "Critical",
    "domain": "Ownership & Governance"
  },
  {
    "code": "P2",
    "title": "Decision-Making Autonomy",
    "desc": "Community holds final authority over decisions.",
    "priority": "Critical",
    "domain": "Governance"
  },
  {
    "code": "P3",
    "title": "Functional Governance",
    "desc": "Transparent and accountable governance system exists.",
    "priority": "Critical",
    "domain": "Governance"
  },
  {
    "code": "P4",
    "title": "Anti-Elite Capture",
    "desc": "Checks and balances to prevent domination by elites or individuals.",
    "priority": "Critical",
    "domain": "Governance"
  },
  {
    "code": "P5",
    "title": "Equitable Benefit Sharing",
    "desc": "Fair distribution of benefits across the community (and/or CBT members).",
    "priority": "Critical",
    "domain": "Economic & Social"
  },
  {
    "code": "P6",
    "title": "Collective Benefits",
    "desc": "Contribution to shared goods and services in the wider community.",
    "priority": "High",
    "domain": "Economic"
  },
  {
    "code": "P7",
    "title": "Financial Transparency",
    "desc": "Open and accessible financial systems.",
    "priority": "Critical",
    "domain": "Governance"
  },
  {
    "code": "P8",
    "title": "Livelihood Integration",
    "desc": "Supports existing livelihoods.",
    "priority": "High",
    "domain": "Economic"
  },
  {
    "code": "P9",
    "title": "Inclusive Participation",
    "desc": "Inclusion of women, youth and marginalized groups.",
    "priority": "High",
    "domain": "Social"
  },
  {
    "code": "P10",
    "title": "Free, Prior and Informed Consent",
    "desc": "Community consent is ensured.",
    "priority": "Critical",
    "domain": "Governance"
  },
  {
    "code": "P11",
    "title": "Continuous Participation",
    "desc": "Ongoing structured engagement.",
    "priority": "High",
    "domain": "Social"
  },
  {
    "code": "P12",
    "title": "Cultural Authenticity",
    "desc": "No distortion or commodification of culture.",
    "priority": "High",
    "domain": "Cultural"
  },
  {
    "code": "P13",
    "title": "Cultural Authority",
    "desc": "Community controls representation.",
    "priority": "Critical",
    "domain": "Cultural"
  },
  {
    "code": "P14",
    "title": "Cultural Protection",
    "desc": "Sacred elements protected.",
    "priority": "High",
    "domain": "Cultural"
  },
  {
    "code": "P15",
    "title": "Environmental Stewardship",
    "desc": "Active local environmental management.",
    "priority": "High",
    "domain": "Environmental"
  },
  {
    "code": "P16",
    "title": "Low Impact Tourism",
    "desc": "Measurable environmental control; impact minimized.",
    "priority": "High",
    "domain": "Environmental"
  },
  {
    "code": "P17",
    "title": "Sustainability",
    "desc": "Long-term protection of resources.",
    "priority": "High",
    "domain": "Environmental"
  },
  {
    "code": "P18",
    "title": "Local Revenue Retention",
    "desc": "Income remains within the community.",
    "priority": "Critical",
    "domain": "Economic"
  },
  {
    "code": "P19",
    "title": "Leakage Reduction",
    "desc": "External dependency minimized.",
    "priority": "High",
    "domain": "Economic"
  },
  {
    "code": "P20",
    "title": "Fair Employment",
    "desc": "Local and fair employment ensured.",
    "priority": "Critical",
    "domain": "Economic"
  },
  {
    "code": "P21",
    "title": "Authentic CBT Structure",
    "desc": "Not externally controlled.",
    "priority": "Critical",
    "domain": "Cross-cutting"
  },
  {
    "code": "P22",
    "title": "Values Alignment",
    "desc": "True CBT values implemented.",
    "priority": "Critical",
    "domain": "Cross-cutting"
  },
  {
    "code": "P23",
    "title": "Community Integration",
    "desc": "Embedded in community life and local structures.",
    "priority": "Medium",
    "domain": "Social"
  },
  {
    "code": "P24",
    "title": "Capacity Building",
    "desc": "Skills development ensured.",
    "priority": "Medium",
    "domain": "Institutional"
  },
  {
    "code": "P25",
    "title": "Accountability",
    "desc": "Primary accountability to the community.",
    "priority": "Critical",
    "domain": "Governance"
  }
];

export const principleGroups = [
  {
    "name": "Ownership & Control",
    "range": "P1–P4",
    "max": 20
  },
  {
    "name": "Equity & Benefits",
    "range": "P5–P8",
    "max": 20
  },
  {
    "name": "Participation",
    "range": "P9–P11",
    "max": 15
  },
  {
    "name": "Cultural Integrity",
    "range": "P12–P14",
    "max": 15
  },
  {
    "name": "Environmental",
    "range": "P15–P17",
    "max": 15
  },
  {
    "name": "Economic Justice",
    "range": "P18–P20",
    "max": 15
  },
  {
    "name": "Authenticity",
    "range": "P21–P22",
    "max": 10
  },
  {
    "name": "Community Embedding",
    "range": "P23–P24",
    "max": 10
  },
  {
    "name": "Accountability",
    "range": "P25",
    "max": 5
  }
];

export const ownershipTypes = [
  {
    "type": "Sole Proprietorship",
    "definition": "Individual owner",
    "control": "Low",
    "profile": "Potentially limited unless the proprietor demonstrates substantive community control, participation and benefit-sharing",
    "scores": "1–2",
    "notes": "Check benefits"
  },
  {
    "type": "Association / Partnership (Community-based)",
    "definition": "Multiple owners",
    "control": "High–Very High",
    "profile": "Potentially high where membership, governance and decision-making are genuinely community-controlled",
    "scores": "4–5",
    "notes": "Check locals"
  },
  {
    "type": "Private Company",
    "definition": "Shareholders",
    "control": "Low–Medium",
    "profile": "Potentially limited unless meaningful community ownership, control and benefit-sharing are demonstrated",
    "scores": "2–3",
    "notes": "Assess structure"
  },
  {
    "type": "Close Corporation",
    "definition": "Small company",
    "control": "Medium",
    "profile": "Potentially variable; depends on actual ownership and community control",
    "scores": "2–3",
    "notes": "Check involvement"
  },
  {
    "type": "Cooperative",
    "definition": "Member-owned",
    "control": "High–Very High",
    "profile": "Potentially high where members are predominantly community members and exercise effective democratic control",
    "scores": "4–5",
    "notes": "Strong CBT"
  },
  {
    "type": "Community Trust",
    "definition": "Community-owned",
    "control": "Very High",
    "profile": "Potentially very high where community beneficiaries hold meaningful governance and decision-making authority",
    "scores": "5",
    "notes": "Ideal"
  },
  {
    "type": "NGO / Non-Profit Organization",
    "definition": "Non-profit",
    "control": "Medium–High",
    "profile": "Potentially high where the community has meaningful governance, control and benefit-sharing arrangements",
    "scores": "3–4",
    "notes": "Check governance"
  },
  {
    "type": "Partnership / Public-Private Partnership",
    "definition": "Public-private",
    "control": "Medium–High",
    "profile": "Variable; depends on the actual distribution of ownership, decision-making authority and benefits",
    "scores": "3–4",
    "notes": "Check equity"
  },
  {
    "type": "Family Business",
    "definition": "Family owned",
    "control": "Medium",
    "profile": "Potentially variable; requires evidence of broader community participation, control and benefit",
    "scores": "3–4",
    "notes": "Check employment"
  },
  {
    "type": "Hybrid / Multiple Ownership Structure",
    "definition": "Mixed",
    "control": "Variable",
    "profile": "Variable; requires assessment of the distribution of ownership, control and benefits among partners",
    "scores": "2–5",
    "notes": "Detailed audit"
  }
];

export const certificationLevels = [
  {
    "level": "Basic CBT",
    "description": "Minimum CBT compliance",
    "range": "50–60%",
    "medals": 1
  },
  {
    "level": "Emerging CBT",
    "description": "Good CBT structure",
    "range": "61–75%",
    "medals": 2
  },
  {
    "level": "Strong CBT",
    "description": "Strong performance",
    "range": "76–85%",
    "medals": 3
  },
  {
    "level": "Advanced CBT",
    "description": "Best practice",
    "range": "86–95%",
    "medals": 4
  },
  {
    "level": "Flagship CBT",
    "description": "Global benchmark",
    "range": "96–100%",
    "medals": 5
  }
];

export const rules = {
  maxClassification: 105,
  maxRating: 250,
  classificationWeight: 0.7,
  ratingWeight: 0.3,
  minOverall: 50,
  minClassification: 50,
  minRating: 50,
  criticalFailure:
    "A Critical CBT Principle is failed where it scores below 3/5, or where the independent expert determines that the principle is substantively absent despite documentary evidence. Critical failure = automatic non-certification.",
  validity: "Validity: 1–3 years depending on level. Weighting and thresholds are provisional and subject to pilot testing.",
  principlesRole:
    "The 25 Core CBT Principles are the integrity filter and interpretative reference. They are not added to, averaged with, or incorporated into the 70:30 certification calculation.",
  ownershipNote:
    "The indicative community-control profiles and score ranges are guidance only and do not constitute predetermined scores. The final CS02 score shall be determined from verified evidence of actual ownership, community control, participation, decision-making authority and benefit distribution; the legal ownership category itself does not determine the score.",
};
