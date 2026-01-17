import { useState, ReactNode } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useDashboardLayout, WidgetLayout } from "@/hooks/useDashboardLayout";
import { DashboardLayoutControls } from "./DashboardLayoutControls";
import { DraggableWidget } from "./DraggableWidget";

interface WidgetConfig {
  id: string;
  label: string;
  component: ReactNode;
}

interface DashboardWidgetContainerProps {
  tabId: string;
  widgets: WidgetConfig[];
}

export function DashboardWidgetContainer({
  tabId,
  widgets,
}: DashboardWidgetContainerProps) {
  const [isEditMode, setIsEditMode] = useState(false);
  const {
    widgets: layoutWidgets,
    sortedVisibleWidgets,
    moveWidget,
    toggleWidgetVisibility,
    resetLayout,
  } = useDashboardLayout(tabId);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      moveWidget(active.id as string, over.id as string);
    }
  };

  // Get widget configs for controls
  const widgetConfigs = widgets.map((w) => ({ id: w.id, label: w.label }));

  // Get sorted widgets to render
  const widgetsToRender = sortedVisibleWidgets
    .map((lw) => widgets.find((w) => w.id === lw.id))
    .filter(Boolean) as WidgetConfig[];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <DashboardLayoutControls
          widgets={layoutWidgets}
          widgetConfigs={widgetConfigs}
          isEditMode={isEditMode}
          onToggleEditMode={() => setIsEditMode(!isEditMode)}
          onToggleVisibility={toggleWidgetVisibility}
          onReset={resetLayout}
        />
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={sortedVisibleWidgets.map((w) => w.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-6">
            {widgetsToRender.map((widget) => (
              <DraggableWidget
                key={widget.id}
                id={widget.id}
                isEditMode={isEditMode}
              >
                {widget.component}
              </DraggableWidget>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
