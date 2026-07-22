import React from "react";
import { DashboardStats } from "./DashboardStats";
import { OrdersHeatmap } from "./OrdersHeatmap";

export const DashboardOverview: React.FC = () => {
  return (
    <div className="space-y-6">
      <DashboardStats />

      {/* Mapa abaixo dos cards */}
      <OrdersHeatmap />
    </div>
  );
};