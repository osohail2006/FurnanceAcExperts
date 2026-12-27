// One line icon per menu entry (24px grid, drawn with the text colour).
const paths: Record<string, string> = {
  "/": "M4 13h6V4H4zM14 20h6v-9h-6zM14 4h6v4h-6zM4 17h6v3H4z",
  "/customers": "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20 20v-1.5a3.5 3.5 0 0 0-2.6-3.4M15.5 4.6a3.5 3.5 0 0 1 0 6.8",
  "/jobs": "M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.9 1.9 0 0 0 2.7 2.7L12 14.2a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.4-.6-.6-2.4Z",
  "/appointments": "M7 3v3M17 3v3M4 8.5h16M5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5ZM8 12.5h2M14 12.5h2M8 16h2",
  "/inventory": "M20 7.5 12 3 4 7.5v9L12 21l8-4.5zM4 7.5l8 4.5 8-4.5M12 12v9",
  "/invoices": "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3",
  "/expenses": "M3 7.5h18v11H3zM3 11h18M7 15h3",
  "/profit": "M4 19h16M5 15l4-4 3 3 7-7M15 7h4v4",
  "/technicians": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21v-1a7 7 0 0 1 14 0v1M9.5 15.5 12 18l2.5-2.5",
  "/users": "M12 3 4.5 6v5.5c0 4.4 3.2 8.3 7.5 9.5 4.3-1.2 7.5-5.1 7.5-9.5V6zM9 12l2 2 4-4",
};

export default function NavIcon({ href }: { href: string }) {
  return (
    <svg className="nv-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[href] ?? paths["/"]} />
    </svg>
  );
}
