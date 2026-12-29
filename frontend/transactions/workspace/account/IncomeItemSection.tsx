import { Box, Stack, Typography } from "@mui/material";
import CollectionEditor from "@/framework/view/CollectionEditor";
import CurrencyEntryField from "@/framework/forms/CurrencyEntryField";
import type { IncomeItemDraft } from "@/transactions/workspace/account/helpers";
import InsetFrame from "@/framework/view/InsetFrame";
import type { JSX } from "react";
import StringEntryField from "@/framework/forms/StringEntryField";

/**
 * Props for the IncomeItemSection component.
 */
interface IncomeItemSectionProps {
  readonly title: string;
  readonly items: IncomeItemDraft[];
  readonly setItems?: ((items: IncomeItemDraft[]) => void) | null;
  readonly createEmptyItem?: (() => IncomeItemDraft) | null;
  readonly addLabel?: string | null;
  readonly allowEmpty?: boolean;
}

/**
 * Displays the income lines or deductions of an account transaction.
 */
const IncomeItemSection = function ({
  title,
  items,
  setItems = null,
  createEmptyItem = null,
  addLabel = null,
  allowEmpty = false,
}: IncomeItemSectionProps): JSX.Element {
  const editable =
    setItems !== null && createEmptyItem !== null && addLabel !== null;
  const updateItem = function (
    index: number,
    recipe: (current: IncomeItemDraft) => IncomeItemDraft,
  ): void {
    if (!editable) {
      return;
    }
    setItems(
      items.map((item, itemIndex) =>
        itemIndex === index ? recipe(item) : item,
      ),
    );
  };

  return (
    <Stack spacing={1.5}>
      {!editable && items.length > 1 ? null : (
        <Typography variant="subtitle2">{title}</Typography>
      )}
      {items.length === 0 && !editable ? (
        <Box
          sx={{
            border: "1px dashed",
            borderColor: "divider",
            borderRadius: 3,
            p: 2,
            textAlign: "center",
          }}
        >
          <Typography variant="body2" color="text.secondary">
            No items available.
          </Typography>
        </Box>
      ) : null}
      <CollectionEditor
        items={items}
        label={title}
        setItems={setItems ?? ((): void => undefined)}
        createItem={
          createEmptyItem ??
          ((): IncomeItemDraft => {
            throw new Error("Cannot create an item in a read-only collection");
          })
        }
        addLabel={addLabel ?? ""}
        readOnly={!editable}
        canDeleteItem={(_, index, currentItems) =>
          allowEmpty || currentItems.length > 1 || index !== 0
        }
        renderItem={(item, index, controls) => (
          <InsetFrame
            key={`${title}-${index}`}
            sx={{
              display: "grid",
              gap: 1.5,
              gridTemplateColumns: {
                xs: "1fr",
                md: editable
                  ? "minmax(0, 1.8fr) minmax(180px, 1fr) auto"
                  : "minmax(0, 1.8fr) minmax(180px, 1fr)",
              },
              alignItems: "start",
            }}
          >
            <StringEntryField
              label="Description"
              value={item.description}
              autoFocus={controls.autoFocus}
              setValue={
                editable
                  ? (nextDescription): void => {
                      updateItem(index, (current) => ({
                        ...current,
                        description: nextDescription,
                      }));
                    }
                  : null
              }
            />
            <CurrencyEntryField
              label="Amount"
              value={item.amount}
              setValue={
                editable
                  ? (nextAmount): void => {
                      updateItem(index, (current) => ({
                        ...current,
                        amount: nextAmount,
                      }));
                    }
                  : null
              }
            />
            {editable ? (
              <Box
                sx={{
                  display: "flex",
                  justifyContent: { xs: "flex-end", md: "center" },
                  pt: { xs: 0, md: 1.25 },
                }}
              >
                {controls.deleteButton}
              </Box>
            ) : null}
          </InsetFrame>
        )}
      />
    </Stack>
  );
};

export default IncomeItemSection;
