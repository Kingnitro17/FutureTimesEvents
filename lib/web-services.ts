/** The services Future Times Events currently advertises on the website. */
export const WEB_SERVICES = [
  {
    slug: "mascots",
    name: "Mascots",
    category: "mascots",
    image: "/assets/mascots.png",
    description:
      "Bring some personality to the occasion with a Future Times mascot appearance.",
    detail:
      "Add a memorable character to your celebration, activation or event. Discuss your occasion, timing and mascot requirements with our team.",
  },
  {
    slug: "cabanas",
    name: "Cabanas",
    category: "tents",
    image: "/assets/cabbana.png",
    description:
      "Create a comfortable space for your guests with our event cabanas.",
    detail:
      "Plan a cabana setup around your venue, guest numbers and event schedule. Our team will help you choose the available size and confirm your dates.",
  },
  {
    slug: "stage",
    name: "Stage hire",
    category: "stages",
    image: "/assets/stage.png",
    description:
      "Give your performances, presentations and headline moments a stage.",
    detail:
      "Tell us about your venue, programme and space requirements so we can help plan the stage setup for your event.",
  },
  {
    slug: "photography-videography",
    name: "Photography & videography",
    category: "media",
    image: "/assets/media.png",
    description:
      "Capture the people, atmosphere and moments that make your event yours.",
    detail:
      "Discuss photography, videography or both with the Future Times team. Share your event schedule and the coverage you need to choose a suitable package.",
  },
  {
    slug: "target-shooting",
    name: "Target shooting",
    category: "paintball",
    image: "/assets/paintball.png",
    description:
      "Add a target-shooting activity using paintball equipment to your event.",
    detail:
      "Our target-shooting service uses paintball equipment. Contact the team to discuss your venue, event dates and the activity setup you have in mind.",
  },
  {
    slug: "premium-sound",
    name: "Premium sound hire",
    category: "audio",
    image: "/assets/speakers.png",
    description:
      "Bring your music, speeches and performances to life with premium sound.",
    detail:
      "Share the size of your venue, your audience and your programme. Our team will help you plan a premium sound setup suited to your event.",
  },
] as const;
export type WebService = (typeof WEB_SERVICES)[number];
export function findWebService(slug: string) {
  return WEB_SERVICES.find((service) => service.slug === slug);
}
/** Only supported packages may appear on web. Shared database/app records are unchanged. */
export function webServiceForPackage(service: {
  name: string;
  category: string;
}) {
  const category = service.category.toLowerCase().trim(),
    name = service.name.toLowerCase();
  if (category === "mascots") return findWebService("mascots");
  if (category === "tents" && /cabana|cabbana/.test(name))
    return findWebService("cabanas");
  if (category === "stages" && !/roof|truss/.test(name))
    return findWebService("stage");
  if (["photography", "videography"].includes(category))
    return findWebService("photography-videography");
  if (category === "audio" && name.includes("premium"))
    return findWebService("premium-sound");
  if (["paintball", "target_shooting"].includes(category))
    return findWebService("target-shooting");
}
export function serviceEnquiryHref(service: WebService) {
  const subject = `${service.name} enquiry · Future Times Events`;
  const body = `Hello Future Times Events,\n\nI’d like to enquire about ${service.name.toLowerCase()}.\n\nEvent date:\nVenue / city:\nGuest numbers:\nWhat I need:\n\nThank you.`;
  return `mailto:support@futuretimesevents.com?${new URLSearchParams({ subject, body }).toString().replaceAll("+", "%20")}`;
}
