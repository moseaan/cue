import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { listen } from "@tauri-apps/api/event";
import { toast } from "sonner";
import { Button } from "../ui/Button";
import { ProgressBar } from "../shared";

type UpdatePhase = "idle" | "checking" | "available" | "downloading" | "installing";

export const UpdateButton: React.FC = () => {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<UpdatePhase>("idle");
  const [progress, setProgress] = useState(0);
  const [version, setVersion] = useState<string | null>(null);
  const downloadedRef = useRef(0);
  const totalRef = useRef(0);

  const runCheck = async (announceUpToDate: boolean) => {
    if (phase === "checking" || phase === "downloading" || phase === "installing") {
      return;
    }
    setPhase("checking");
    try {
      const update = await check();
      if (update) {
        setVersion(update.version);
        setPhase("available");
      } else {
        setVersion(null);
        setPhase("idle");
        if (announceUpToDate) {
          toast.success(t("footer.upToDate"));
        }
      }
    } catch (error) {
      console.error("Failed to check for updates:", error);
      setPhase("idle");
      toast.error(t("settings.about.update.checkFailed"));
    }
  };

  useEffect(() => {
    const unlisten = listen("check-for-updates", () => {
      void runCheck(true);
    });
    void runCheck(false);
    return () => {
      unlisten.then((fn) => fn());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const install = async () => {
    try {
      setPhase("downloading");
      setProgress(0);
      downloadedRef.current = 0;
      totalRef.current = 0;

      const update = await check();
      if (!update) {
        setPhase("idle");
        toast.success(t("footer.upToDate"));
        return;
      }

      await update.downloadAndInstall((event) => {
        switch (event.event) {
          case "Started":
            downloadedRef.current = 0;
            totalRef.current = event.data.contentLength ?? 0;
            break;
          case "Progress":
            downloadedRef.current += event.data.chunkLength;
            if (totalRef.current > 0) {
              setProgress(
                Math.min(
                  100,
                  Math.round((downloadedRef.current / totalRef.current) * 100),
                ),
              );
            }
            break;
          case "Finished":
            setProgress(100);
            setPhase("installing");
            break;
        }
      });
      await relaunch();
    } catch (error) {
      console.error("Failed to install update:", error);
      setPhase("available");
      toast.error(t("settings.about.update.installFailed"));
    }
  };

  const busy = phase === "checking" || phase === "downloading" || phase === "installing";
  const label =
    phase === "checking"
      ? t("footer.checkingUpdates")
      : phase === "downloading"
        ? t("footer.downloading", { progress: String(progress) })
        : phase === "installing"
          ? t("footer.installing")
          : phase === "available"
            ? t("settings.about.update.download", { version: version ?? "" })
            : t("settings.about.update.button");

  return (
    <div className="flex flex-col items-end gap-2 min-w-[160px]">
      <Button
        variant={phase === "available" ? "primary" : "secondary"}
        size="md"
        disabled={busy}
        onClick={() => {
          if (phase === "available") {
            void install();
          } else {
            void runCheck(true);
          }
        }}
      >
        {label}
      </Button>
      {phase === "downloading" && progress > 0 && (
        <ProgressBar
          progress={[{ id: "update", percentage: progress }]}
          size="large"
        />
      )}
    </div>
  );
};
