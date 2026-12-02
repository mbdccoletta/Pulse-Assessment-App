// ui/app/components/DeclarationsModal.tsx
//
// Controls an administrator declares because Pulse cannot read them without an account credential
// (data/declarations.ts). One switch per control, saved for the whole environment with the date; a save re-runs the
// assessment. Labels only; what each control does is in the criterion's own text.

import React, { useEffect, useState } from "react";
import { Button } from "@dynatrace/strato-components/buttons";
import { FormField, Switch } from "@dynatrace/strato-components/forms";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Modal } from "@dynatrace/strato-components/overlays";
import { ExternalLink, Text } from "@dynatrace/strato-components/typography";
import { localeTag, useLang, useTr } from "../i18n/lang";
import { loadDeclarations, saveDeclaration, type Declarations } from "../data/declarations";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Called after a save: the host re-runs the assessment. */
  onSaved: () => void;
}

const IP_ALLOWLIST_DOC = "https://docs.dynatrace.com/docs/manage/account-management/settings/ip-allowlist";

export const DeclarationsModal: React.FC<Props> = ({ open, onClose, onSaved }) => {
  const tr = useTr();
  const lang = useLang();
  const [stored, setStored] = useState<Declarations>({});
  const [ipAllowlist, setIpAllowlist] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFailed(false);
    let cancelled = false;
    void loadDeclarations().then(d => {
      if (cancelled) return;
      setStored(d);
      setIpAllowlist(d.ipAllowlist?.enabled === true);
    });
    return () => { cancelled = true; };
  }, [open]);

  const save = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await saveDeclaration("ipAllowlist", ipAllowlist);
      onSaved();
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const declaredAt = stored.ipAllowlist ? new Date(stored.ipAllowlist.at).toLocaleDateString(localeTag(lang)) : null;

  return (
    <Modal show={open} onDismiss={() => { if (!busy) onClose(); }} title={tr("Declared controls", "Controles declarados", "Controles declarados")} size="small">
      <Flex flexDirection="column" gap={12}>
        <FormField>
          <Switch value={ipAllowlist} onChange={setIpAllowlist} disabled={busy}>
            {tr("IP allowlist enabled in Account Management", "IP allowlist ativa no Account Management", "IP allowlist activa en Account Management")}
          </Switch>
        </FormField>
        <Flex gap={12} alignItems="center" flexWrap="wrap">
          {declaredAt && (
            <Text textStyle="small">
              {stored.ipAllowlist?.enabled
                ? tr(`Declared on ${declaredAt}`, `Declarada em ${declaredAt}`, `Declarada el ${declaredAt}`)
                : tr(`Declared off on ${declaredAt}`, `Declarada desativada em ${declaredAt}`, `Declarada desactivada el ${declaredAt}`)}
            </Text>
          )}
          <ExternalLink href={IP_ALLOWLIST_DOC}>{tr("IP allowlist", "IP allowlist", "IP allowlist")}</ExternalLink>
        </Flex>
        {failed && <Text textStyle="small">{tr("The declaration could not be saved.", "Não foi possível salvar a declaração.", "No se pudo guardar la declaración.")}</Text>}
        <Flex justifyContent="flex-end" gap={8}>
          <Button onClick={onClose} disabled={busy}>{tr("Cancel", "Cancelar", "Cancelar")}</Button>
          <Button onClick={() => void save()} loading={busy} variant="emphasized" color="primary">
            {tr("Save and run", "Salvar e rodar", "Guardar y ejecutar")}
          </Button>
        </Flex>
      </Flex>
    </Modal>
  );
};
