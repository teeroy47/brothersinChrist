import { create } from "zustand";

export type VisibilityTier = "PRIVATE" | "PARTNER_ONLY" | "LEADER_DISCLOSED" | "CIRCLE_SHARED";

export interface CheckInFormData {
  prayerDays: number;
  bibleDays: number;
  attendedMeeting: boolean;
  metAccountability: boolean;
  servingContribution: string;
  strugglesAndNeeds: string;
  strugglesVisibility: VisibilityTier;
  praiseReport: string;
  praiseVisibility: VisibilityTier;
  flags: string[];
  flagsVisibility: VisibilityTier;
}

/**
 * Automatically derives pastoral concern flags from weekly check-in responses.
 */
export function deriveAutoFlags(data: CheckInFormData): string[] {
  const autoFlags: string[] = [];

  if (data.prayerDays < 4 || data.bibleDays < 4) {
    autoFlags.push("God Pillar Slipping");
  }
  if (!data.attendedMeeting) {
    autoFlags.push("Missed Gathering");
  }
  if (!data.metAccountability) {
    autoFlags.push("Isolated from Partner");
  }
  if (data.strugglesAndNeeds.trim().length > 15) {
    autoFlags.push("Needs Encouragement");
  }

  return Array.from(new Set([...autoFlags, ...data.flags]));
}

const initialForm: CheckInFormData = {
  prayerDays: 5,
  bibleDays: 4,
  attendedMeeting: true,
  metAccountability: true,
  servingContribution: "",
  strugglesAndNeeds: "",
  strugglesVisibility: "PRIVATE",
  praiseReport: "",
  praiseVisibility: "CIRCLE_SHARED",
  flags: [],
  flagsVisibility: "PARTNER_ONLY",
};

interface CheckInState {
  currentStep: number;
  formData: CheckInFormData;
  isSubmitting: boolean;
  submitSuccess: boolean;
  setStep: (step: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  updateField: <K extends keyof CheckInFormData>(field: K, value: CheckInFormData[K]) => void;
  toggleFlag: (flag: string) => void;
  setSubmitting: (submitting: boolean) => void;
  setSuccess: (success: boolean) => void;
  resetForm: () => void;
}

export const useCheckInStore = create<CheckInState>((set) => ({
  currentStep: 1,
  formData: initialForm,
  isSubmitting: false,
  submitSuccess: false,
  setStep: (step) => set({ currentStep: step }),
  nextStep: () => set((state) => ({ currentStep: Math.min(state.currentStep + 1, 4) })),
  prevStep: () => set((state) => ({ currentStep: Math.max(state.currentStep - 1, 1) })),
  updateField: (field, value) =>
    set((state) => ({
      formData: { ...state.formData, [field]: value },
    })),
  toggleFlag: (flag) =>
    set((state) => {
      const exists = state.formData.flags.includes(flag);
      return {
        formData: {
          ...state.formData,
          flags: exists
            ? state.formData.flags.filter((f) => f !== flag)
            : [...state.formData.flags, flag],
        },
      };
    }),
  setSubmitting: (isSubmitting) => set({ isSubmitting }),
  setSuccess: (submitSuccess) => set({ submitSuccess }),
  resetForm: () => set({ currentStep: 1, formData: initialForm, submitSuccess: false }),
}));
