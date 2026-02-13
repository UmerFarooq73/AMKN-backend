import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Customer } from './customer';
import { Consultant } from './consultant';
import { Message } from './message';

export class ChatSession extends Model<InferAttributes<ChatSession>, InferCreationAttributes<ChatSession>> {
  declare chatSessionId?: CreationOptional<number>;
  declare customerId: ForeignKey<Customer['customerId']>;
  declare customer: NonAttribute<Customer>;
  declare consultantId: ForeignKey<Consultant['consultantId']>;
  declare consultant: NonAttribute<Consultant>;
  declare startedAt: string;
  declare endedAt: string;
  declare chatSession: NonAttribute<Message>;
}

export function initializeChatSession(sequelize: Sequelize) {
  ChatSession.init(
    {
      chatSessionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      customerId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      startedAt: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      endedAt: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      underscored: true,
      tableName: 'chat_sessions',
      sequelize,
    },
  );
}

export function establishRelationsChatSession() {
  // ConsultantId fieldType.code : AAA ONETOMANY

  ChatSession.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });

  Consultant.hasMany(ChatSession, {
    sourceKey: 'consultantId',
    foreignKey: 'consultantId',
    as: 'chatSessions',
  });

  // CustomerId fieldType.code : AAA ONETOMANY

  ChatSession.belongsTo(Customer, {
    foreignKey: 'customerId',
    as: 'customer',
  });

  Customer.hasMany(ChatSession, {
    sourceKey: 'customerId',
    foreignKey: 'customerId',
    as: 'chatSessions',
  });
}
