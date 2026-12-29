-- A conta nasce com CPF e CEP. Nascimento e endereço continuam na etapa "Seus dados", que é gravada inteira ou não é gravada.
ALTER TABLE "professionals"
  DROP CONSTRAINT "professionals_personal_complete",
  ADD CONSTRAINT "professionals_account_complete" CHECK (num_nonnulls(cpf, cep) IN (0, 2)),
  ADD CONSTRAINT "professionals_personal_complete" CHECK (
    num_nonnulls(birth_date, street, number, district, address_city_id) IN (0, 5)
    AND (birth_date IS NULL OR cpf IS NOT NULL)
  );
