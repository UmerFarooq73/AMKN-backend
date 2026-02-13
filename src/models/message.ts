import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { ChatSession } from './chatSession';

export class Message extends Model<InferAttributes<Message>, InferCreationAttributes<Message>> {
  declare messageId?: CreationOptional<number>;
  declare senderId: number;
  declare sessionId: ForeignKey<ChatSession['chatSessionId']>;
  declare chatSession: NonAttribute<ChatSession>;
  declare messageText: string;
  declare type?: CreationOptional<string>;
}

export function initializeMessage(sequelize: Sequelize) {
  Message.init(
    {
      messageId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      senderId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      sessionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      messageText: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      type: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      underscored: true,
      tableName: 'messages',
      sequelize,
    },
  );
}

export function establishRelationsMessage() {
  // SessionId fieldType.code : AAA ONETOMANY

  Message.belongsTo(ChatSession, {
    foreignKey: 'sessionId',
    as: 'chatSession',
  });

  ChatSession.hasMany(Message, {
    sourceKey: 'chatSessionId',
    foreignKey: 'sessionId',
    as: 'messages',
  });
}
