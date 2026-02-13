import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db';

export class AiNote extends Model {
  public id!: number;
  public bookingId!: number;
  public sessionId!: string;
  public notes!: string;
  public partialNotes!: string;
}

AiNote.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    bookingId: { type: DataTypes.INTEGER, allowNull: false },
    sessionId: { type: DataTypes.STRING, allowNull: false },
    notes: { type: DataTypes.TEXT, allowNull: true },
    partialNotes: { type: DataTypes.TEXT, allowNull: true },
  },
  { sequelize, tableName: 'ai_notes' }
);
