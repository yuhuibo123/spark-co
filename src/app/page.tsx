"use client";

import { useEffect, useRef, useState } from "react";
import type React from "react";
import { Layout } from "../components/Layout";
import { ComposePage } from "../features/ComposePage";
import { ContextPage } from "../features/ContextPage";
import { CrmPage } from "../features/CrmPage";
import { HomePage } from "../features/HomePage";
import { InspirationPage } from "../features/InspirationPage";
import { WorkspacePage } from "../features/WorkspacePage";
import { ReflectPage } from "../features/ReflectPage";
import { profileSections } from "../data/product";
import { apiClient } from "../services/apiClient";
import type { ModuleId, OnboardingStatus, ProfileDraft, RemixLaunch } from "../types";

const emptyStatus: OnboardingStatus = { profile: false, guide: false, draft: false };
const emptyProfile: ProfileDraft = {
  creator_background: "",
  interests_preferences: "",
  target_followers: "",
  account_positioning: "",
  content_pillars: "",
  monetization_direction: "",
  boundaries: "",
  historical_performance: "",
  fan_language: "",
  current_stage: "",
};

type ProfileResponse = {
  ok: boolean;
  profile: ProfileDraft;
};

export default function DashboardPage() {
  const [active, setActive] = useState<ModuleId>("home");
  const [taskStatus, setTaskStatus] = useState<OnboardingStatus>(emptyStatus);
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>(emptyProfile);
  const [remixLaunch, setRemixLaunch] = useState<RemixLaunch | null>(null);
  const [profileStatus, setProfileStatus] = useState<"loading" | "saving" | "saved" | "error">(
    "loading",
  );
  const profileLoadedRef = useRef(false);
  const lastSavedProfileRef = useRef(JSON.stringify(emptyProfile));

  useEffect(() => {
    const savedStatus = window.localStorage.getItem("spark-onboarding-status");
    if (savedStatus) setTaskStatus(JSON.parse(savedStatus) as OnboardingStatus);

    let cancelled = false;
    apiClient<ProfileResponse>("/api/profile")
      .then(({ data }) => {
        if (cancelled) return;
        const nextProfile = { ...emptyProfile, ...data.profile };
        lastSavedProfileRef.current = JSON.stringify(nextProfile);
        setProfileDraft(nextProfile);
        setProfileStatus("saved");
        profileLoadedRef.current = true;
      })
      .catch(() => {
        if (cancelled) return;
        setProfileStatus("error");
        profileLoadedRef.current = true;
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    window.localStorage.setItem("spark-onboarding-status", JSON.stringify(taskStatus));
  }, [taskStatus]);

  useEffect(() => {
    const isComplete =
      profileSections.every((item) => profileDraft[item.key]?.trim()) &&
      Boolean(profileDraft.content_pillars?.trim());
    setTaskStatus((current) => ({ ...current, profile: isComplete }));
  }, [profileDraft]);

  useEffect(() => {
    if (!profileLoadedRef.current) return;
    const serializedProfile = JSON.stringify(profileDraft);
    if (serializedProfile === lastSavedProfileRef.current) return;

    setProfileStatus("saving");
    const timer = window.setTimeout(() => {
      apiClient<ProfileResponse>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(profileDraft),
      })
        .then(() => {
          lastSavedProfileRef.current = serializedProfile;
          setProfileStatus("saved");
        })
        .catch(() => {
          setProfileStatus("error");
        });
    }, 700);

    return () => window.clearTimeout(timer);
  }, [profileDraft]);

  const pages: Record<ModuleId, React.ReactElement> = {
    home: (
      <HomePage
        onOpenGuide={() => setTaskStatus((current) => ({ ...current, guide: true }))}
        onOpenProfile={() => setActive("context")}
        taskStatus={taskStatus}
      />
    ),
    context: (
      <ContextPage
        profileDraft={profileDraft}
        onProfileChange={setProfileDraft}
        saveStatus={profileStatus}
      />
    ),
    compose: <ComposePage onOpenWorkspace={() => setActive("workspace")} remixLaunch={remixLaunch} />,
    workspace: <WorkspacePage />,
    inspiration: (
      <InspirationPage
        onStartRemix={(payload) => {
          setRemixLaunch(payload);
          setTaskStatus((current) => ({ ...current, draft: true }));
          setActive("compose");
        }}
      />
    ),
    crm: <CrmPage />,
    reflect: <ReflectPage />,
  };

  return (
    <Layout active={active} onNavigate={setActive}>
      {pages[active]}
    </Layout>
  );
}
