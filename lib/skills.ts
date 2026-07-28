// Greenhouse skills — DESIGN_SPEC §3.4.
// Each skill becomes a leaf on the growing plant, ordered base → top
// (language foundations → frameworks → data → cloud/devops → AI).
// Icons reuse assets from the original portfolio; skills without an icon render
// a leaf + label only. TODO: add icons for MySQL/Docker/AWS/S3/GCP/LangChain.

export interface Skill {
  name: string;
  icon?: string;
}

export const SKILLS: Skill[] = [
  { name: "JavaScript", icon: "/skillIcons/java_script.png" },
  { name: "C++" },
  { name: "React", icon: "/skillIcons/react_js.png" },
  { name: "Next.js", icon: "/skillIcons/next_js.png" },
  { name: "Tailwind", icon: "/skillIcons/tailwind.png" },
  { name: "Node.js", icon: "/skillIcons/node_js.png" },
  { name: "Socket.io" },
  { name: "REST API", icon: "/skillIcons/api.png" },
  { name: "MongoDB", icon: "/skillIcons/mongo_db.png" },
  { name: "MySQL" },
  { name: "Docker" },
  { name: "AWS" },
  { name: "S3" },
  { name: "GCP" },
  { name: "Git", icon: "/skillIcons/git.svg" },
  { name: "GitHub", icon: "/skillIcons/github.svg" },
  { name: "LangChain" },
  { name: "Vibe Coding" },
];
