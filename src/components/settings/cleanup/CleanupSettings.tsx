import React from "react";
import { useTranslation } from "react-i18next";
import { SettingsGroup } from "../../ui/SettingsGroup";
import { SettingContainer } from "../../ui/SettingContainer";
import { Dropdown } from "../../ui/Dropdown";
import { PostProcessingToggle } from "../PostProcessingToggle";
import { ShortcutInput } from "../ShortcutInput";
import { useSettings } from "../../../hooks/useSettings";
import type { S1MiniContext, S1MiniStructure, S1MiniStyling } from "@/bindings";

const STYLING: { value: S1MiniStyling; labelKey: string }[] = [
  { value: "casual", labelKey: "settings.cleanup.styling.casual" },
  { value: "semi-casual", labelKey: "settings.cleanup.styling.semiCasual" },
  { value: "semi-formal", labelKey: "settings.cleanup.styling.semiFormal" },
  { value: "formal", labelKey: "settings.cleanup.styling.formal" },
];

const STRUCTURE: { value: S1MiniStructure; labelKey: string }[] = [
  { value: "prose", labelKey: "settings.cleanup.structure.prose" },
  { value: "lists", labelKey: "settings.cleanup.structure.lists" },
];

const CONTEXT: { value: S1MiniContext; labelKey: string }[] = [
  { value: "general", labelKey: "settings.cleanup.context.general" },
  { value: "email", labelKey: "settings.cleanup.context.email" },
];

export const CleanupSettings: React.FC = () => {
  const { t } = useTranslation();
  const { getSetting, updateSetting, isUpdating } = useSettings();

  const styling = (getSetting("s1mini_styling") || "semi-formal") as S1MiniStyling;
  const structure = (getSetting("s1mini_structure") || "prose") as S1MiniStructure;
  const context = (getSetting("s1mini_context") || "general") as S1MiniContext;

  return (
    <div className="max-w-3xl w-full mx-auto space-y-6">
      <SettingsGroup title={t("settings.cleanup.title")}>
        <PostProcessingToggle descriptionMode="tooltip" grouped={true} />
        <ShortcutInput shortcutId="transcribe_with_post_process" grouped={true} />
        <SettingContainer
          title={t("settings.cleanup.engine.title")}
          description={t("settings.cleanup.engine.description")}
          grouped={true}
          layout="stacked"
        >
          <p className="text-sm text-mid-gray">
            {t("settings.cleanup.engine.credit")}
          </p>
        </SettingContainer>
      </SettingsGroup>

      <SettingsGroup title={t("settings.cleanup.protocol")}>
        <SettingContainer
          title={t("settings.cleanup.styling.title")}
          description={t("settings.cleanup.styling.description")}
          grouped={true}
        >
          <Dropdown
            options={STYLING.map((o) => ({
              value: o.value,
              label: t(o.labelKey),
            }))}
            selectedValue={styling}
            onSelect={(value) =>
              updateSetting("s1mini_styling", value as S1MiniStyling)
            }
            disabled={isUpdating("s1mini_styling")}
          />
        </SettingContainer>
        <SettingContainer
          title={t("settings.cleanup.structure.title")}
          description={t("settings.cleanup.structure.description")}
          grouped={true}
        >
          <Dropdown
            options={STRUCTURE.map((o) => ({
              value: o.value,
              label: t(o.labelKey),
            }))}
            selectedValue={structure}
            onSelect={(value) =>
              updateSetting("s1mini_structure", value as S1MiniStructure)
            }
            disabled={isUpdating("s1mini_structure")}
          />
        </SettingContainer>
        <SettingContainer
          title={t("settings.cleanup.context.title")}
          description={t("settings.cleanup.context.description")}
          grouped={true}
        >
          <Dropdown
            options={CONTEXT.map((o) => ({
              value: o.value,
              label: t(o.labelKey),
            }))}
            selectedValue={context}
            onSelect={(value) =>
              updateSetting("s1mini_context", value as S1MiniContext)
            }
            disabled={isUpdating("s1mini_context")}
          />
        </SettingContainer>
      </SettingsGroup>
    </div>
  );
};
