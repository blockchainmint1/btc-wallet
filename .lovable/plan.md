## Add 12/24-word seed toggle to wallet creation

### What we're building
Add a toggle on the Create wallet flow so users can choose between a **12-word** or **24-word** recovery phrase. The existing code already supports both (`newMnemonic(128)` and `newMnemonic(256)`); we just need to expose it in the UI.

### Placement
The toggle will appear on the **"Before you generate a seed"** warning step, since it affects the phrase generated on the next screen. We'll show it as a simple segmented control: **[ 12 words | 24 words ]**.

### Changes

1. **`src/routes/onboarding.create.tsx`**
   - Add state `wordCount: 12 | 24` (default `12`).
   - Replace the fixed `newMnemonic(128)` memo with one that re-generates when `wordCount` changes.
   - In the **warning step**, add a segmented toggle below the bullet list that switches `wordCount`.
   - In the **reveal step**, change the static "12 words" text to render dynamically based on `wordCount`.
   - In the **confirm step**, adjust `confirmIdxs` to pick from 12 or 24 indices depending on `wordCount`.
   - In the **reveal step grid**, use `grid-cols-2 sm:grid-cols-4` when 24 words to avoid an overly tall layout (or keep 3-col if it fits).

2. **No backend or crypto changes needed**
   - `src/lib/wallet/hd.ts` already accepts `128 | 256`.

### Result
Users can explicitly pick a 24-word seed for maximum entropy / future Ledger compatibility, or stay with the shorter 12-word default.