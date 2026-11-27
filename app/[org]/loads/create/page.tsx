"use client";

import { useCallback } from "react";

import { useScopedRouter } from "@/shared/ui";
import { CreateLoadPage } from "@/widgets/create-load-page";

export default function CreateLoadRoute() {
  const router = useScopedRouter();

  const goToList = useCallback(() => {
    router.push("/loads");
  }, [router]);

  return <CreateLoadPage onBack={goToList} />;
}
