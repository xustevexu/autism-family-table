/** National links used across the site. Each URL was confirmed as a real
 * public page (opened, or published by the agency and blocked only to bots).
 */
export const national = [
  {
    id: "cdc-ei",
    label: "CDC early intervention contacts by state",
    href: "https://www.cdc.gov/act-early/early-intervention/contact-information-by-state.html",
    note: "Phones on our state pages come from this list, reviewed by CDC on February 17, 2026.",
  },
  {
    id: "cdc-act",
    label: "CDC: what early intervention is",
    href: "https://www.cdc.gov/act-early/early-intervention/index.html",
    note: "Plain-language overview from Learn the Signs. Act Early.",
  },
  {
    id: "cdc-concerned",
    label: "CDC: concerned about your child's development",
    href: "https://www.cdc.gov/act-early/families/concerned.html",
    note: "How to ask for an evaluation without waiting on a referral.",
  },
  {
    id: "cdc-autism",
    label: "CDC autism information",
    href: "https://www.cdc.gov/autism/",
    note: "Federal public-health overview.",
  },
  {
    id: "ecta",
    label: "ECTA Center: Part C coordinators and websites",
    href: "https://ectacenter.org/contact/ptccoord.asp",
    note: "Technical-assistance list of early intervention lead agencies. Data current as of December 8, 2026.",
  },
  {
    id: "pti",
    label: "Find your Parent Training and Information Center",
    href: "https://www.parentcenterhub.org/find-your-center/",
    note: "Federally funded centers that teach families how special education works. Free to families.",
  },
  {
    id: "idea",
    label: "Individuals with Disabilities Education Act (IDEA)",
    href: "https://sites.ed.gov/idea/",
    note: "The federal special education law. Part C is birth to 3. Part B is ages 3 through 21.",
  },
  {
    id: "ndrn",
    label: "Protection and Advocacy agencies (NDRN)",
    href: "https://www.ndrn.org/about/ndrn-member-agencies/",
    note: "Every state has a legal-rights office for people with disabilities. This is the member list.",
  },
  {
    id: "rsa",
    label: "State vocational rehabilitation agencies",
    href: "https://rsa.ed.gov/about/states",
    note: "Employment services for people with disabilities, listed by the Rehabilitation Services Administration.",
  },
  {
    id: "acl",
    label: "State Councils on Developmental Disabilities",
    href: "https://acl.gov/programs/aging-and-disability-networks/state-councils-developmental-disabilities",
    note: "Administration for Community Living. Councils advocate and fund projects. They are not a substitute for services.",
  },
  {
    id: "medicaid",
    label: "Medicaid home and community-based services",
    href: "https://www.medicaid.gov/medicaid/home-community-based-services/index.html",
    note: "Federal overview of HCBS waivers. Each state runs its own programs and interest lists.",
  },
  {
    id: "ada",
    label: "ADA.gov",
    href: "https://www.ada.gov/",
    note: "U.S. Department of Justice. The Americans with Disabilities Act.",
  },
  {
    id: "988",
    label: "988 Suicide and Crisis Lifeline",
    href: "https://988lifeline.org/",
    note: "Call or text 988. Use 911 if someone is in immediate danger.",
  },
  {
    id: "able-ssa",
    label: "SSA spotlight on ABLE accounts",
    href: "https://www.ssa.gov/ssi/spotlights/spot-able.html",
    note: "Social Security's 2026 explanation of ABLE accounts.",
  },
  {
    id: "able-irs",
    label: "IRS: ABLE accounts",
    href: "https://www.irs.gov/government-entities/federal-state-local-governments/able-accounts-tax-benefit-for-people-with-disabilities",
    note: "Tax overview. Disability onset before age 46, starting in 2026.",
  },
  {
    id: "able-nrc",
    label: "ABLE National Resource Center",
    href: "https://www.ablenrc.org/",
    note: "Compare state ABLE programs. This site does not rank them.",
  },
  {
    id: "ssi",
    label: "Supplemental Security Income (SSI)",
    href: "https://www.ssa.gov/ssi/",
    note: "Official Social Security page. Dollar limits change. Read them here, not from memory.",
  },
  {
    id: "trusts",
    label: "SSA spotlight on trusts",
    href: "https://www.ssa.gov/ssi/spotlights/spot-trusts.htm",
    note: "How some trusts affect SSI. A lawyer should draft any special needs trust.",
  },
  {
    id: "sna",
    label: "Special Needs Alliance",
    href: "https://www.specialneedsalliance.org/",
    note: "A nonprofit of lawyers who practice special needs planning. Not a recommendation of any one lawyer.",
  },
  {
    id: "asan",
    label: "Autistic Self Advocacy Network",
    href: "https://autisticadvocacy.org/",
    note: "Autistic-led policy and resources.",
  },
  {
    id: "autism-society",
    label: "Autism Society",
    href: "https://autismsociety.org/",
    note: "National affiliate network and information line resources.",
  },
  {
    id: "comm-first",
    label: "Communication First",
    href: "https://communicationfirst.org/",
    note: "Civil rights organization for people who need communication tools beyond speech.",
  },
  {
    id: "asha-aac",
    label: "ASHA: augmentative and alternative communication",
    href: "https://www.asha.org/public/speech/disorders/aac/",
    note: "American Speech-Language-Hearing Association, public explanation of AAC.",
  },
  {
    id: "sibs",
    label: "Sibling Support Project",
    href: "https://siblingsupport.org/",
    note: "Home of Sibshops and sibling resources.",
  },
];

export function nationalById(id) {
  const item = national.find((entry) => entry.id === id);
  if (!item) throw new Error(`Missing national link ${id}`);
  return item;
}
