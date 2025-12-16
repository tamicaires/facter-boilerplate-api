import { IsString, IsUUID, IsNotEmpty } from 'class-validator';

export class SwitchCompanyDto {
  @IsString()
  @IsUUID('4', { message: 'companyId deve ser um UUID válido' })
  @IsNotEmpty({ message: 'companyId é obrigatório' })
  companyId: string;
}
