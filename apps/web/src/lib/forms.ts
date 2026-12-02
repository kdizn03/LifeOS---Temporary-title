import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type FieldValues, type UseFormProps, type UseFormReturn } from "react-hook-form";
import type { ZodType, ZodTypeDef } from "zod";

/**
 * Shared React Hook Form + Zod helper foundation for Phase 1+ feature forms.
 */
export function useValidatedForm<TFieldValues extends FieldValues>(
  schema: ZodType<TFieldValues, ZodTypeDef, TFieldValues>,
  options?: Omit<UseFormProps<TFieldValues>, "resolver">,
): UseFormReturn<TFieldValues> {
  return useForm<TFieldValues>({
    ...options,
    resolver: zodResolver(schema),
  });
}
