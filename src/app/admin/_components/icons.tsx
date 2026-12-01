/* Simple line icons for the admin menu. */
const base = { viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const Icons = {
  dashboard: (
    <svg {...base}><path d="M3 11a7 7 0 1 1 14 0" /><path d="M10 11l3-4" /><path d="M2.5 15h15" /></svg>
  ),
  posts: (
    <svg {...base}><path d="M13.5 3.5l3 3L8 15l-4 1 1-4z" /><path d="M11.5 5.5l3 3" /></svg>
  ),
  media: (
    <svg {...base}><rect x="2.5" y="4" width="15" height="12" rx="1.5" /><circle cx="7" cy="8" r="1.5" /><path d="M17.5 13l-4-4-6 7" /></svg>
  ),
  pages: (
    <svg {...base}><path d="M5 2.5h7l3.5 3.5v11.5H5z" /><path d="M12 2.5V6h3.5" /><path d="M7.5 10h5M7.5 13h5" /></svg>
  ),
  seo: (
    <svg {...base}><path d="M3 16.5V12M7.5 16.5V9M12 16.5V11M16.5 16.5V4" /><path d="M3 8l4.5-4 4.5 3 4.5-4" /></svg>
  ),
  products: (
    <svg {...base}><path d="M3 3.5h2l2 9.5h8.5l1.5-7H6" /><circle cx="8" cy="16.5" r="1.2" /><circle cx="14.5" cy="16.5" r="1.2" /></svg>
  ),
  appearance: (
    <svg {...base}><path d="M13 3l4 4-8.5 8.5H4.5v-4z" /><path d="M3 17.5h14" /></svg>
  ),
  tools: (
    <svg {...base}><path d="M12.5 3.5a3.5 3.5 0 0 0-3.3 4.6L3.5 13.8 6.2 16.5l5.7-5.7a3.5 3.5 0 0 0 4.6-3.3l-2 2-2-.6-.6-2z" /></svg>
  ),
  users: (
    <svg {...base}><circle cx="10" cy="6.5" r="3.5" /><path d="M3 17.5c.8-3.4 3.6-5 7-5s6.2 1.6 7 5" /></svg>
  ),
  settings: (
    <svg {...base}><path d="M3 5.5h8M15 5.5h2M3 10h2M9 10h8M3 14.5h6M13 14.5h4" /><circle cx="13" cy="5.5" r="2" /><circle cx="7" cy="10" r="2" /><circle cx="11" cy="14.5" r="2" /></svg>
  ),
  leaf: (
    <svg viewBox="0 0 20 20" fill="currentColor"><path d="M17 3C9 3 4 7 4 13c0 1.2.3 2.3.8 3.2C6 12 8.5 9.5 12 8c-3 2-5.2 4.6-6.3 8.4.9.4 1.9.6 3 .6C14 17 17 11 17 3z" /></svg>
  ),
  collapse: (
    <svg {...base} width="18" height="18"><circle cx="10" cy="10" r="7.5" /><path d="M11.5 7L8.5 10l3 3" /></svg>
  ),
  menu: (
    <svg {...base} width="20" height="20"><path d="M3 5h14M3 10h14M3 15h14" /></svg>
  ),
};
