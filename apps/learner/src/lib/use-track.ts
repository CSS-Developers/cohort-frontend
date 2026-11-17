"use client";
import { useQuery } from "@tanstack/react-query";
import { api, qk } from "./api";

/** The learner's current enrollment and its track (flagship exam code drives readiness, §5.1). */
export function useCurrentTrack() {
  const enrollments = useQuery({ queryKey: qk.enrollments, queryFn: api.listEnrollments });
  const enrollment = enrollments.data?.[0];
  const track = useQuery({ queryKey: qk.track(enrollment?.track_slug ?? ""), queryFn: () => api.getTrack(enrollment!.track_slug), enabled: !!enrollment });
  return { enrollment, track: track.data, isLoading: enrollments.isLoading || track.isLoading, error: enrollments.error ?? track.error };
}
