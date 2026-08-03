import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  CreateStudentTransactionDto,
  StudentTransactionDeleteParamsDto,
  StudentTransactionShowParamsDto,
  StudentTransactionUpdateParamsDto,
  UpdateStudentTransactionDto,
} from './dto/student-transaction.dto';
import { StudentTransactionsService } from './student-transactions.service';

@Controller('financials/student-transactions')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class StudentTransactionsController {
  constructor(private readonly studentTransactions: StudentTransactionsService) {}

  @Get()
  @AuthorizationCell('financials.student-transactions', 'view')
  list() {
    return this.studentTransactions.list();
  }

  @Get(':groupId/:studentId/:academicYearId')
  @AuthorizationCell('financials.student-transactions', 'view')
  show(@Param() params: StudentTransactionShowParamsDto) {
    return this.studentTransactions.show(params.groupId, params.studentId, params.academicYearId);
  }

  @Post()
  @AuthorizationCell('financials.student-transactions', 'create')
  create(@Body() body: CreateStudentTransactionDto) {
    return this.studentTransactions.create(body);
  }

  @Put(':groupId/:studentId')
  @AuthorizationCell('financials.student-transactions', 'update')
  update(@Param() params: StudentTransactionUpdateParamsDto, @Body() body: UpdateStudentTransactionDto) {
    return this.studentTransactions.update(params.groupId, params.studentId, body);
  }

  @Delete(':groupId/:studentId/:academicYearId')
  @HttpCode(204)
  @AuthorizationCell('financials.student-transactions', 'delete')
  async remove(@Param() params: StudentTransactionDeleteParamsDto): Promise<void> {
    await this.studentTransactions.remove(
      params.groupId,
      params.studentId,
      params.academicYearId,
    );
  }
}
