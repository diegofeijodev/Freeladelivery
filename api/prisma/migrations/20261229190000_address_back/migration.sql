-- O cadastro volta a pedir o CEP e o endereço completo. Quem criou a conta sem CEP, na tarde de 29/12, preenche em "Seus dados".
ALTER TABLE "professionals"
  DROP CONSTRAINT "professionals_birth_needs_cpf",
  ADD COLUMN "cep" TEXT,
  ADD COLUMN "street" TEXT,
  ADD COLUMN "number" TEXT,
  ADD COLUMN "complement" TEXT,
  ADD COLUMN "district" TEXT,
  ADD COLUMN "address_city_id" INTEGER,
  ADD CONSTRAINT "professionals_address_city_id_fkey" FOREIGN KEY ("address_city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "professionals_cep_format" CHECK (cep ~ '^[0-9]{8}$');

-- Sem o endereço, "Seus dados" está por fazer: a data sai para a etapa abrir de novo, e o CPF fica.
UPDATE "professionals" SET "birth_date" = NULL WHERE "birth_date" IS NOT NULL;

ALTER TABLE "professionals"
  ADD CONSTRAINT "professionals_personal_complete" CHECK (
    num_nonnulls(birth_date, street, number, district, address_city_id) IN (0, 5)
    AND (birth_date IS NULL OR (cpf IS NOT NULL AND cep IS NOT NULL))
  );
