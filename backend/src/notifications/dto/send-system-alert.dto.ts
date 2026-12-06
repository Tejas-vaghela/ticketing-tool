import { IsArray, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SendSystemAlertDto {
  @IsString()
  @IsNotEmpty({ message: 'Alert title is required.' })
  title!: string;

  @IsString()
  @IsNotEmpty({ message: 'Alert message is required.' })
  message!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetUserIds?: string[];
}
