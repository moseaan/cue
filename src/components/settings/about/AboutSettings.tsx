import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { getVersion } from "@tauri-apps/api/app";
import { SettingsGroup } from "../../ui/SettingsGroup";
import { SettingContainer } from "../../ui/SettingContainer";
import { AppDataDirectory } from "../AppDataDirectory";
import { ThemeSelector } from "../ThemeSelector";
import { UpdateChecksToggle } from "../UpdateChecksToggle";
import { UpdateButton } from "../../update-checker/UpdateButton";
import HandyHand from "../../icons/HandyHand";

export const AboutSettings: React.FC = () => {
  const { t } = useTranslation();
  const [version, setVersion] = useState("");

  useEffect(() => {
    const fetchVersion = async () => {
      try {
        const appVersion = await getVersion();
        setVersion(appVersion);
      } catch (error) {
        console.error("Failed to get app version:", error);
        setVersion("0.1.0");
      }
    };

    fetchVersion();
  }, []);

  return (
    <div className="max-w-3xl w-full mx-auto space-y-6">
      <div className="flex flex-col items-center gap-3 py-4">
        <HandyHand width={72} height={72} />
        <div className="text-center">
          <h1 className="text-[20px] font-medium tracking-[0.01em]">CUE</h1>
          <p className="text-sm text-mid-gray mt-1">
            {t("settings.about.tagline")}
          </p>
        </div>
      </div>

      <SettingsGroup title={t("settings.about.title")}>
        <ThemeSelector descriptionMode="tooltip" grouped={true} />
        <SettingContainer
          title={t("settings.about.version.title")}
          description={t("settings.about.version.description")}
          grouped={true}
        >
          {/* eslint-disable-next-line i18next/no-literal-string */}
          <span className="text-sm font-mono">v{version}</span>
        </SettingContainer>
        <SettingContainer
          title={t("settings.about.update.title")}
          description={t("settings.about.update.description")}
          grouped={true}
        >
          <UpdateButton />
        </SettingContainer>
        <UpdateChecksToggle descriptionMode="tooltip" grouped={true} />
        <SettingContainer
          title={t("settings.about.cleanupModel.title")}
          description={t("settings.about.cleanupModel.description")}
          grouped={true}
          layout="stacked"
        >
          <p className="text-sm text-mid-gray">
            {t("settings.about.cleanupModel.credit")}
          </p>
        </SettingContainer>
        <SettingContainer
          title={t("settings.about.derived.title")}
          description={t("settings.about.derived.description")}
          grouped={true}
          layout="stacked"
        >
          <p className="text-sm text-mid-gray">
            {t("settings.about.derived.details")}
          </p>
        </SettingContainer>
        <AppDataDirectory descriptionMode="tooltip" grouped={true} />
      </SettingsGroup>
    </div>
  );
};
