"use client";

import { useReportWebVitals } from "next/web-vitals";
import { reportWebVital } from "../lib/monitoring";

export default function WebVitals() {
  useReportWebVitals(metric => {
    reportWebVital({ id: metric.id, name: metric.name, value: metric.value, rating: metric.rating });
  });
  return null;
}
