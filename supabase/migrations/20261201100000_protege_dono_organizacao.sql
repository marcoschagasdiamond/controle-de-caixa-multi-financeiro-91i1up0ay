-- Protege o dono da organização (organizacoes.criada_por) contra rebaixamento.
-- Regra: o vínculo do dono nunca pode deixar de ser 'admin' — nem pela tela,
-- nem por chamada direta à API. Os demais admins continuam podendo ser rebaixados.

CREATE OR REPLACE FUNCTION public.impede_rebaixar_dono_organizacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.papel = 'admin' AND NEW.papel IS DISTINCT FROM 'admin' THEN
    IF EXISTS (
      SELECT 1 FROM public.organizacoes o
      WHERE o.id = OLD.organizacao_id AND o.criada_por = OLD.user_id
    ) THEN
      RAISE EXCEPTION 'O dono da organização não pode ser rebaixado a membro.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS organizacao_usuarios_protege_dono ON public.organizacao_usuarios;
CREATE TRIGGER organizacao_usuarios_protege_dono
  BEFORE UPDATE OF papel ON public.organizacao_usuarios
  FOR EACH ROW EXECUTE FUNCTION public.impede_rebaixar_dono_organizacao();
