import { useState, useEffect, useCallback } from "react";

export interface WidgetLayout {
  id: string;
  order: number;
  visible: boolean;
}

export interface DashboardTabLayout {
  widgets: WidgetLayout[];
}

export interface DashboardLayoutState {
  [tabId: string]: DashboardTabLayout;
}

const STORAGE_KEY = "admin-dashboard-layout";

const defaultLayouts: DashboardLayoutState = {
  overview: {
    widgets: [
      { id: "stats", order: 0, visible: true },
      { id: "alerts", order: 1, visible: true },
      { id: "activity", order: 2, visible: true },
      { id: "charts", order: 3, visible: true },
    ],
  },
  clients: {
    widgets: [
      { id: "stats", order: 0, visible: true },
      { id: "repartition", order: 1, visible: true },
      { id: "recent", order: 2, visible: true },
      { id: "docs-pending", order: 3, visible: true },
    ],
  },
  admin: {
    widgets: [
      { id: "stats", order: 0, visible: true },
      { id: "pipeline", order: 1, visible: true },
      { id: "recent-leads", order: 2, visible: true },
      { id: "recent-tickets", order: 3, visible: true },
    ],
  },
  finances: {
    widgets: [
      { id: "stats", order: 0, visible: true },
      { id: "chart", order: 1, visible: true },
      { id: "invoices", order: 2, visible: true },
      { id: "quotes", order: 3, visible: true },
    ],
  },
  ia: {
    widgets: [
      { id: "stats", order: 0, visible: true },
      { id: "agents-chart", order: 1, visible: true },
      { id: "internal-agents", order: 2, visible: true },
      { id: "executions", order: 3, visible: true },
    ],
  },
  partners: {
    widgets: [
      { id: "stats", order: 0, visible: true },
      { id: "top-partners", order: 1, visible: true },
      { id: "distribution", order: 2, visible: true },
      { id: "recent", order: 3, visible: true },
    ],
  },
  support: {
    widgets: [
      { id: "stats", order: 0, visible: true },
      { id: "priority-chart", order: 1, visible: true },
      { id: "recent-tickets", order: 2, visible: true },
      { id: "resolution", order: 3, visible: true },
    ],
  },
};

export function useDashboardLayout(tabId: string) {
  const [layouts, setLayouts] = useState<DashboardLayoutState>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Merge with defaults to handle new widgets
        return { ...defaultLayouts, ...parsed };
      }
    } catch (e) {
      console.error("Error loading dashboard layout:", e);
    }
    return defaultLayouts;
  });

  const currentLayout = layouts[tabId] || defaultLayouts[tabId] || { widgets: [] };

  const updateLayout = useCallback(
    (newWidgets: WidgetLayout[]) => {
      setLayouts((prev) => {
        const updated = {
          ...prev,
          [tabId]: { widgets: newWidgets },
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch (e) {
          console.error("Error saving dashboard layout:", e);
        }
        return updated;
      });
    },
    [tabId]
  );

  const moveWidget = useCallback(
    (activeId: string, overId: string) => {
      const widgets = [...currentLayout.widgets];
      const activeIndex = widgets.findIndex((w) => w.id === activeId);
      const overIndex = widgets.findIndex((w) => w.id === overId);

      if (activeIndex !== -1 && overIndex !== -1) {
        const [moved] = widgets.splice(activeIndex, 1);
        widgets.splice(overIndex, 0, moved);
        // Update order values
        widgets.forEach((w, i) => (w.order = i));
        updateLayout(widgets);
      }
    },
    [currentLayout.widgets, updateLayout]
  );

  const toggleWidgetVisibility = useCallback(
    (widgetId: string) => {
      const widgets = currentLayout.widgets.map((w) =>
        w.id === widgetId ? { ...w, visible: !w.visible } : w
      );
      updateLayout(widgets);
    },
    [currentLayout.widgets, updateLayout]
  );

  const resetLayout = useCallback(() => {
    const defaultLayout = defaultLayouts[tabId];
    if (defaultLayout) {
      updateLayout(defaultLayout.widgets);
    }
  }, [tabId, updateLayout]);

  const getSortedWidgets = useCallback(() => {
    return [...currentLayout.widgets]
      .filter((w) => w.visible)
      .sort((a, b) => a.order - b.order);
  }, [currentLayout.widgets]);

  return {
    widgets: currentLayout.widgets,
    sortedVisibleWidgets: getSortedWidgets(),
    moveWidget,
    toggleWidgetVisibility,
    resetLayout,
  };
}
