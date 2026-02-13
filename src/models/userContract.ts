import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { User } from './user';
import { Contract } from './contract';

export class UserContract extends Model<InferAttributes<UserContract>, InferCreationAttributes<UserContract>> {
  declare id?: CreationOptional<number>;
  declare userId: ForeignKey<User['userId']>;
  declare contractId: ForeignKey<Contract['id']>;
  declare signatureUrl?: string | null;
  declare pdfFilePath?: string | null;
  declare signedAt?: Date;
  declare status: 'pending' | 'signed' | 'rejected';

  // Correct NonAttribute type declaration
  declare user?: NonAttribute<User>;
  declare contract?: NonAttribute<Contract>;
}

// Add proper type for sequelize parameter
export function initializeUserContract(sequelize: Sequelize) {
  UserContract.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      contractId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      signatureUrl: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      pdfFilePath: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      signedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING,       
        allowNull: false,
        defaultValue: 'pending',
        validate: {
          isIn: [['pending', 'signed', 'rejected']], 
        },
      }
    },
    {
      underscored: false,
      tableName: 'user_contracts',
      sequelize,
      timestamps: true,
    },
  );
}

export function establishRelationsUserContract() {
  // UserContract belongs to User
  UserContract.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
  });
  
  // User has many UserContracts
  User.hasMany(UserContract, {
    sourceKey: 'userId',
    foreignKey: 'userId',
    as: 'userContracts', // User's contracts
  });

  // UserContract belongs to Contract
  UserContract.belongsTo(Contract, {
    foreignKey: 'contractId',
    as: 'contract',
  });
  
  // Contract has many UserContracts (different alias!)
  Contract.hasMany(UserContract, {
    sourceKey: 'id',
    foreignKey: 'contractId',
    as: 'contractUsers', // Changed from 'userContracts' to 'contractUsers'
  });
}