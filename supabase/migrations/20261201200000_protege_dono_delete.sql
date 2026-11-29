-- Protege o dono da organização (organizacoes.criada_por) contra REMOÇÃO
-- (exclusão do vínculo) em organizacao_usuarios. Complementa o gatilho de
-- rebaixamento da migração 20261201100000 (que cobre apenas UPDATE de papel):
-- aqui o DELETE do vínculo do dono é recusado, venha da tela ou direto do banco.

CREATE OR REPLACE FUNCTION public.impede_remover_dono_organizacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.organizacoes o
    WHERE o.id = OLD.organizacao_id AND o.criada_por = OLD.user_id
  ) THEN
    RAISE EXCEPTION 'O dono da organização não pode ser removido.'
      USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS organizacao_usuarios_protege_dono_delete ON public.organizacao_usuarios;
CREATE TRIGGER organizacao_usuarios_protege_dono_delete
  BEFORE DELETE ON public.organizacao_usuarios
  FOR EACH ROW EXECUTE FUNCTION public.impede_remover_dono_organizacao();
