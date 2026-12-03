import { Globe } from "lucide-react";
import { TwitterIcon, GithubIcon, LinkedinIcon } from "./BrandIcons.jsx";

export const BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/anyblog";

export const MAX_IMAGE_MB = 5;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

export const SOCIAL_LINKS = [
  { key: "websiteUrl", label: "Website", Icon: Globe },
  { key: "twitterUrl", label: "Twitter / X", Icon: TwitterIcon },
  { key: "githubUrl", label: "GitHub", Icon: GithubIcon },
  { key: "linkedinUrl", label: "LinkedIn", Icon: LinkedinIcon },
];