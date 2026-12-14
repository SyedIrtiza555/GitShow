import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/shared/api-client/queryClient";
import { hydrateUiStoresFromCache } from "@/shared/cache/hydrateUiStores";
import { AppAssistantProvider } from "@/shared/assistant-primitives";
import { AppShell } from "@/routes/AppShell";
import "@/styles/theme.css";

hydrateUiStoresFromCache();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AppAssistantProvider>
        <AppShell />
      </AppAssistantProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
