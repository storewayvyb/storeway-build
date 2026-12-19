// The option and variant rules live in @storeway/utilities so the vendor dashboard uses the same ones.
export {
  MAX_OPTIONS, MAX_VARIANTS, countCombinations, validateOptions, generateCombinations,
  comboKey, variantTitle, isValidCombination,
} from '@storeway/utilities';
export type { OptionDef, Checked } from '@storeway/utilities';
