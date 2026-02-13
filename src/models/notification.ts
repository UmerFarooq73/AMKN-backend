import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { NotificationSender } from './notificationSender';

export class Notification extends Model<InferAttributes<Notification>, InferCreationAttributes<Notification>> {
  declare notificationId?: CreationOptional<number>;
  declare title?: CreationOptional<string>;
  declare titleAr?: CreationOptional<string>;
  declare body?: CreationOptional<string>;
  declare bodyAr?: CreationOptional<string>;
  declare imgUrl?: CreationOptional<string>;
  declare icon?: CreationOptional<string>;
  declare notification: NonAttribute<NotificationSender>;
}

export function initializeNotification(sequelize: Sequelize) {
  Notification.init(
    {
      notificationId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      title: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      titleAr: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      body: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      bodyAr: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      imgUrl: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      icon: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      underscored: true,
      tableName: 'notifications',
      sequelize,
    },
  );
}

export function establishRelationsNotification() {}
