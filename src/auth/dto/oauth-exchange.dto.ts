import { IsNotEmpty, IsString } from 'class-validator';

export class OAuthExchangeDto {
  @IsString()
  @IsNotEmpty({ message: 'OAuth exchange code is required' })
  code: string;
}
