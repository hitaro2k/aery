"use client";

import { useState } from "react";
import { HomeScreen } from "@/components/HomeScreen";
import { GuideScreen } from "@/components/GuideScreen";
import { ItemReviewScreen } from "@/components/ItemReviewScreen";
import { ProcessingScreen } from "@/components/ProcessingScreen";
import { ProfileScreen } from "@/components/ProfileScreen";
import { ResultScreen } from "@/components/ResultScreen";
import { SelfieScreen, type AvatarOption } from "@/components/SelfieScreen";
import type { DetectedClothingItem } from "@/lib/clothingAnalysis";
import type { TryOnImages } from "@/lib/tryOnViews";

type Screen = "home" | "item-review" | "selfie" | "processing" | "result" | "profile" | "guide";

export default function Home() {
  const [screen, setScreen] = useState<Screen>("guide");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [wardrobeSaved, setWardrobeSaved] = useState(false);
  const [uploadedItem, setUploadedItem] = useState<string | null>(null);
  const [uploadedItemBack, setUploadedItemBack] = useState<string | null>(null);
  const [selectedClothingItem, setSelectedClothingItem] = useState<DetectedClothingItem | null>(null);
  const [generatedFits, setGeneratedFits] = useState<TryOnImages>({});
  const [tryOnError, setTryOnError] = useState<string | null>(null);
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarOption>({
    name: "Ary",
    src: "/avatars/Ary.png",
  });

  function openProfile() {
    setIsLoggedIn(true);
    setScreen("profile");
  }

  function startFitGeneration(avatar: AvatarOption = selectedAvatar) {
    setSelectedAvatar(avatar);
    setGeneratedFits({});
    setTryOnError(null);
    setScreen("processing");
  }

  function captureItem(frontImageUrl: string, backImageUrl: string | null) {
    setUploadedItem(frontImageUrl);
    setUploadedItemBack(backImageUrl);
    setSelectedClothingItem(null);
    setScreen("item-review");
  }

  function confirmClothingItem(item: DetectedClothingItem) {
    setSelectedClothingItem(item);
    setScreen("selfie");
  }

  if (screen === "guide") {
    return (
      <main className="min-h-dvh overflow-x-hidden bg-[#030303] text-white">
        <GuideScreen onBack={() => setScreen("home")} />
      </main>
    );
  }

  return (
    <main className="min-h-dvh overflow-x-hidden bg-[#030303] text-white md:grid md:place-items-center md:bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.08),transparent_32%),linear-gradient(180deg,#030303,#0f0e0c_52%,#030303)] md:p-8">
      <div className="relative min-h-dvh w-full overflow-hidden bg-[#030303] md:h-[860px] md:min-h-0 md:max-h-[calc(100vh-64px)] md:w-[430px] md:rounded-[48px] md:border md:border-white/12 md:shadow-[0_30px_120px_rgba(0,0,0,0.68),0_0_70px_rgba(255,255,255,0.08)]">
        <div className="absolute inset-x-0 top-0 hidden h-7 items-center justify-center md:flex">
          <div className="mt-3 h-1.5 w-24 rounded-full bg-white/18" />
        </div>
        <div className="aery-scrollless h-full overflow-y-auto md:pt-7">
          {screen === "home" && (
            <HomeScreen
              isLoggedIn={isLoggedIn}
              onOpenGuide={() => setScreen("guide")}
              onOpenProfile={openProfile}
              uploadedItem={uploadedItem}
              onCaptureItem={captureItem}
            />
          )}
          {screen === "profile" && (
            <ProfileScreen
              onBack={() => setScreen("home")}
              uploadedItem={uploadedItem}
              wardrobeSaved={wardrobeSaved}
            />
          )}
          {screen === "item-review" && (
            <ItemReviewScreen
              frontImage={uploadedItem}
              backImage={uploadedItemBack}
              onBack={() => setScreen("home")}
              onConfirm={confirmClothingItem}
            />
          )}
          {screen === "selfie" && (
            <SelfieScreen
              onCapture={(avatar) => startFitGeneration(avatar)}
              selectedAvatar={selectedAvatar}
              onChooseAvatar={startFitGeneration}
            />
          )}
          {screen === "processing" && (
            <ProcessingScreen
              avatar={selectedAvatar}
              uploadedItem={uploadedItem}
              selectedClothingItem={selectedClothingItem}
              onComplete={({ images, error }) => {
                setGeneratedFits(images);
                setTryOnError(error);
                setWardrobeSaved(true);
                setScreen("result");
              }}
            />
          )}
          {screen === "result" && (
            <ResultScreen
              avatar={selectedAvatar}
              uploadedItem={uploadedItem}
              selectedClothingItem={selectedClothingItem}
              generatedFits={generatedFits}
              initialError={tryOnError}
              onRestart={() => setScreen("home")}
            />
          )}
        </div>
      </div>
    </main>
  );
}
