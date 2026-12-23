import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");

  return {
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(env.SUPABASE_URL ?? ""),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(env.SUPABASE_PUBLISHABLE_KEY ?? ""),
    },
    build: {
      rollupOptions: {
        input: {
          main: "index.html",
          english: "en/index.html",
          tournaments: "tournaments.html",
          englishTournaments: "en/tournaments.html",
          dashboard: "dashboard.html",
          englishDashboard: "en/dashboard.html",
        },
      },
    },
  };
});
